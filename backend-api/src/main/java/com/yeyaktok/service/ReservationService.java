package com.yeyaktalk.service;

import com.yeyaktalk.domain.*;
import com.yeyaktalk.dto.ReservationDtos.*;
import com.yeyaktalk.repository.*;
import com.yeyaktalk.sse.ReservationStreamService;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.List;
import java.util.UUID;

@Service
public class ReservationService {
    private static final List<String> DEFAULT_SLOTS = List.of("10:00", "12:00", "14:00", "16:00", "18:00");

    private final StoreRepository storeRepo;
    private final BlockedSlotRepository blockedSlotRepo;
    private final ReservationRepository reservationRepo;
    private final ReservationEventRepository eventRepo;
    private final ReservationStreamService streamService;

    public ReservationService(StoreRepository storeRepo,
                              BlockedSlotRepository blockedSlotRepo,
                              ReservationRepository reservationRepo,
                              ReservationEventRepository eventRepo,
                              ReservationStreamService streamService) {
        this.storeRepo = storeRepo;
        this.blockedSlotRepo = blockedSlotRepo;
        this.reservationRepo = reservationRepo;
        this.eventRepo = eventRepo;
        this.streamService = streamService;
    }

    @Transactional(readOnly = true)
    public List<StoreResponse> listStores() {
        return storeRepo.findAll().stream()
            .map(s -> new StoreResponse(s.getId(), s.getOwnerId(), s.getName(), s.getCategory(),
                s.getCapacityPerSlot(), s.isAutoBlockOnConfirm(), DEFAULT_SLOTS))
            .toList();
    }

    @Transactional(readOnly = true)
    public StoreResponse getStore(UUID storeId) {
        Store s = storeRepo.findById(storeId).orElseThrow(() -> new IllegalArgumentException("STORE_NOT_FOUND"));
        return new StoreResponse(s.getId(), s.getOwnerId(), s.getName(), s.getCategory(),
            s.getCapacityPerSlot(), s.isAutoBlockOnConfirm(), DEFAULT_SLOTS);
    }

    @Transactional(readOnly = true)
    public AvailabilityResponse getAvailability(UUID storeId, LocalDate date) {
        Store store = storeRepo.findById(storeId).orElseThrow(() -> new IllegalArgumentException("STORE_NOT_FOUND"));
        List<String> blocked = blockedSlotRepo.findAllByStoreIdAndSlotDate(storeId, date)
            .stream().map(BlockedSlot::getTimeSlot).toList();

        List<SlotAvailability> slots = DEFAULT_SLOTS.stream().map(slot -> {
            long confirmed = reservationRepo.countByStoreIdAndSlotDateAndTimeSlotAndStatus(
                storeId, date, slot, ReservationStatus.CONFIRMED);
            boolean isBlocked = blocked.contains(slot);
            boolean available = !isBlocked && confirmed < store.getCapacityPerSlot();
            return new SlotAvailability(slot, available, isBlocked, confirmed, store.getCapacityPerSlot());
        }).toList();

        return new AvailabilityResponse(storeId, date, slots);
    }

    @Transactional
    public ReservationResponse create(CreateRequest req) {
        Store store = storeRepo.findByIdForUpdate(req.storeId())
            .orElseThrow(() -> new IllegalArgumentException("STORE_NOT_FOUND"));

        if (req.slotDate() == null || req.timeSlot() == null || req.timeSlot().isBlank()) {
            throw new IllegalArgumentException("SLOT_REQUIRED");
        }
        if (!DEFAULT_SLOTS.contains(req.timeSlot())) {
            throw new IllegalArgumentException("INVALID_SLOT");
        }
        if (blockedSlotRepo.existsByStoreIdAndSlotDateAndTimeSlot(store.getId(), req.slotDate(), req.timeSlot())) {
            throw new IllegalStateException("SLOT_BLOCKED");
        }

        long confirmedCount = reservationRepo.countByStoreIdAndSlotDateAndTimeSlotAndStatus(
            store.getId(), req.slotDate(), req.timeSlot(), ReservationStatus.CONFIRMED);
        if (confirmedCount >= store.getCapacityPerSlot()) {
            throw new IllegalStateException("CAPACITY_FULL");
        }

        Instant expiresAt = Instant.now().plus(Duration.ofMinutes(30));
        Reservation saved = reservationRepo.save(new Reservation(
            store.getId(), req.customerId(), req.slotDate(), req.timeSlot(),
            req.guests() <= 0 ? 1 : req.guests(), req.memo(), expiresAt
        ));
        eventRepo.save(new ReservationEvent(saved.getId(), "CUSTOMER", "REQUESTED"));

        ReservationResponse res = ReservationResponse.from(saved);
        streamService.publish(store.getId(), "reservation.created", res);
        return res;
    }

    @Transactional
    public ReservationResponse decide(UUID reservationId, DecisionRequest req) {
        Reservation rsv = reservationRepo.findByIdForUpdate(reservationId)
            .orElseThrow(() -> new IllegalArgumentException("RESERVATION_NOT_FOUND"));

        Store store = storeRepo.findByIdForUpdate(rsv.getStoreId())
            .orElseThrow(() -> new IllegalArgumentException("STORE_NOT_FOUND"));

        if (!store.getOwnerId().equals(req.ownerId())) {
            throw new SecurityException("FORBIDDEN");
        }
        if (rsv.getStatus() != ReservationStatus.PENDING) {
            throw new IllegalStateException("INVALID_STATE");
        }

        switch (req.action()) {
            case "CONFIRM" -> confirmReservation(rsv, store);
            case "REJECT" -> {
                rsv.reject();
                eventRepo.save(new ReservationEvent(rsv.getId(), "OWNER", "REJECTED"));
            }
            case "PROPOSE" -> {
                String proposed = req.proposedTimeSlot();
                if (proposed == null || proposed.isBlank()) {
                    throw new IllegalArgumentException("PROPOSED_SLOT_REQUIRED");
                }
                if (!DEFAULT_SLOTS.contains(proposed)) {
                    throw new IllegalArgumentException("INVALID_SLOT");
                }
                rsv.propose(proposed);
                eventRepo.save(new ReservationEvent(rsv.getId(), "OWNER", "PROPOSED"));
            }
            default -> throw new IllegalArgumentException("UNKNOWN_ACTION");
        }

        ReservationResponse res = ReservationResponse.from(rsv);
        streamService.publish(store.getId(), "reservation.updated", res);
        return res;
    }

    private void confirmReservation(Reservation rsv, Store store) {
        String slot = rsv.getTimeSlot();
        if (blockedSlotRepo.existsByStoreIdAndSlotDateAndTimeSlot(rsv.getStoreId(), rsv.getSlotDate(), slot)) {
            throw new IllegalStateException("SLOT_BLOCKED");
        }
        long confirmedCount = reservationRepo.countByStoreIdAndSlotDateAndTimeSlotAndStatus(
            rsv.getStoreId(), rsv.getSlotDate(), slot, ReservationStatus.CONFIRMED);
        if (confirmedCount >= store.getCapacityPerSlot()) {
            throw new IllegalStateException("CAPACITY_FULL");
        }

        rsv.confirm();
        eventRepo.save(new ReservationEvent(rsv.getId(), "OWNER", "CONFIRMED"));

        if (store.isAutoBlockOnConfirm() && confirmedCount + 1 >= store.getCapacityPerSlot()) {
            blockSlotInternal(rsv.getStoreId(), rsv.getSlotDate(), slot, BlockReason.BOOKED_FULL);
        }
    }

    @Transactional
    public ReservationResponse respondToProposal(UUID reservationId, ProposalResponseRequest req) {
        Reservation rsv = reservationRepo.findByIdForUpdate(reservationId)
            .orElseThrow(() -> new IllegalArgumentException("RESERVATION_NOT_FOUND"));

        if (!rsv.getCustomerId().equals(req.customerId())) throw new SecurityException("FORBIDDEN");
        if (rsv.getStatus() != ReservationStatus.PROPOSED) throw new IllegalStateException("INVALID_STATE");

        Store store = storeRepo.findByIdForUpdate(rsv.getStoreId())
            .orElseThrow(() -> new IllegalArgumentException("STORE_NOT_FOUND"));

        if ("REJECT".equals(req.action())) {
            rsv.rejectProposal();
            eventRepo.save(new ReservationEvent(rsv.getId(), "CUSTOMER", "REJECTED_PROPOSAL"));
        } else if ("ACCEPT".equals(req.action())) {
            String targetSlot = rsv.getProposedTimeSlot();
            if (blockedSlotRepo.existsByStoreIdAndSlotDateAndTimeSlot(store.getId(), rsv.getSlotDate(), targetSlot)) {
                throw new IllegalStateException("SLOT_BLOCKED");
            }
            long confirmedCount = reservationRepo.countByStoreIdAndSlotDateAndTimeSlotAndStatus(
                store.getId(), rsv.getSlotDate(), targetSlot, ReservationStatus.CONFIRMED);
            if (confirmedCount >= store.getCapacityPerSlot()) {
                throw new IllegalStateException("CAPACITY_FULL");
            }

            rsv.acceptProposal();
            eventRepo.save(new ReservationEvent(rsv.getId(), "CUSTOMER", "ACCEPTED_PROPOSAL"));

            if (store.isAutoBlockOnConfirm() && confirmedCount + 1 >= store.getCapacityPerSlot()) {
                blockSlotInternal(store.getId(), rsv.getSlotDate(), targetSlot, BlockReason.BOOKED_FULL);
            }
        } else {
            throw new IllegalArgumentException("UNKNOWN_ACTION");
        }

        ReservationResponse res = ReservationResponse.from(rsv);
        streamService.publish(store.getId(), "reservation.updated", res);
        return res;
    }

    @Transactional
    public SlotState toggleSlot(ToggleSlotRequest req) {
        Store store = storeRepo.findByIdForUpdate(req.storeId())
            .orElseThrow(() -> new IllegalArgumentException("STORE_NOT_FOUND"));
        if (!store.getOwnerId().equals(req.ownerId())) {
            throw new SecurityException("FORBIDDEN");
        }
        if (!DEFAULT_SLOTS.contains(req.timeSlot())) {
            throw new IllegalArgumentException("INVALID_SLOT");
        }

        var existing = blockedSlotRepo.findByStoreIdAndSlotDateAndTimeSlot(
            store.getId(), req.slotDate(), req.timeSlot());

        boolean blocked;
        if (existing.isPresent()) {
            // Guard: if the slot was auto-blocked because it's full, only allow reopen when it's no longer full.
            if (existing.get().getReason() == BlockReason.BOOKED_FULL) {
                long confirmedCount = reservationRepo.countByStoreIdAndSlotDateAndTimeSlotAndStatus(
                    store.getId(), req.slotDate(), req.timeSlot(), ReservationStatus.CONFIRMED);
                if (confirmedCount >= store.getCapacityPerSlot()) {
                    throw new IllegalStateException("SLOT_STILL_FULL");
                }
            }
            blockedSlotRepo.delete(existing.get());
            blocked = false;
        } else {
            blockSlotInternal(store.getId(), req.slotDate(), req.timeSlot(), BlockReason.MANUAL);
            blocked = true;
        }

        SlotState state = new SlotState(req.slotDate(), req.timeSlot(), blocked);
        streamService.publish(store.getId(), "slot.toggled", state);
        return state;
    }

    private void blockSlotInternal(UUID storeId, LocalDate date, String slot, BlockReason reason) {
        if (blockedSlotRepo.existsByStoreIdAndSlotDateAndTimeSlot(storeId, date, slot)) {
            return;
        }
        try {
            blockedSlotRepo.save(new BlockedSlot(storeId, date, slot, reason));
        } catch (DataIntegrityViolationException ignored) {
            // concurrent insert - already blocked, safe to ignore
        }
    }

    @Scheduled(fixedDelay = 60_000)
    @Transactional
    public void expirePendingReservations() {
        List<Reservation> expiredList =
            reservationRepo.findAllByStatusAndExpiresAtBefore(ReservationStatus.PENDING, Instant.now());
        for (Reservation r : expiredList) {
            r.expire();
            eventRepo.save(new ReservationEvent(r.getId(), "SYSTEM", "EXPIRED"));
            streamService.publish(r.getStoreId(), "reservation.expired", ReservationResponse.from(r));
        }
    }

    @Transactional(readOnly = true)
    public List<ReservationResponse> listInbox(UUID storeId) {
        return reservationRepo.findAllByStoreIdAndStatusOrderByCreatedAtDesc(storeId, ReservationStatus.PENDING)
            .stream().map(ReservationResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<ReservationResponse> listByStoreAndDate(UUID storeId, LocalDate date) {
        return reservationRepo.findAllByStoreIdAndSlotDateOrderByCreatedAtDesc(storeId, date)
            .stream().map(ReservationResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<ReservationResponse> listByStoreAndCustomer(UUID storeId, UUID customerId) {
        return reservationRepo.findAllByStoreIdAndCustomerIdOrderByCreatedAtDesc(storeId, customerId)
            .stream().map(ReservationResponse::from).toList();
    }
}

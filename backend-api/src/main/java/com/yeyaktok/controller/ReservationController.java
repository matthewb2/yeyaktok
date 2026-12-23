package com.yeyaktalk.controller;

import com.yeyaktalk.dto.ReservationDtos.*;
import com.yeyaktalk.repository.BlockedSlotRepository;
import com.yeyaktalk.service.ReservationService;
import com.yeyaktalk.sse.ReservationStreamService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class ReservationController {
    private final ReservationService reservationService;
    private final BlockedSlotRepository blockedSlotRepo;
    private final ReservationStreamService streamService;

    public ReservationController(ReservationService reservationService,
                                 BlockedSlotRepository blockedSlotRepo,
                                 ReservationStreamService streamService) {
        this.reservationService = reservationService;
        this.blockedSlotRepo = blockedSlotRepo;
        this.streamService = streamService;
    }

    @GetMapping("/stores")
    public List<StoreResponse> stores() {
        return reservationService.listStores();
    }

    @GetMapping("/stores/{storeId}")
    public StoreResponse store(@PathVariable UUID storeId) {
        return reservationService.getStore(storeId);
    }

    @GetMapping("/stores/{storeId}/availability")
    public AvailabilityResponse availability(
        @PathVariable UUID storeId,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return reservationService.getAvailability(storeId, date);
    }

    @GetMapping("/stores/{storeId}/blocked-slots")
    public List<String> blockedSlots(
        @PathVariable UUID storeId,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return blockedSlotRepo.findAllByStoreIdAndSlotDate(storeId, date)
            .stream().map(b -> b.getTimeSlot()).toList();
    }

    @PostMapping("/reservations")
    public ReservationResponse create(@RequestBody CreateRequest req) {
        return reservationService.create(req);
    }

    @GetMapping("/stores/{storeId}/reservations")
    public List<ReservationResponse> reservations(
        @PathVariable UUID storeId,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
        @RequestParam(required = false) UUID customerId
    ) {
        if (customerId != null) {
            return reservationService.listByStoreAndCustomer(storeId, customerId);
        }
        LocalDate target = date != null ? date : LocalDate.now(java.time.ZoneId.of("Asia/Seoul"));
        return reservationService.listByStoreAndDate(storeId, target);
    }

    @GetMapping("/owner/inbox")
    public List<ReservationResponse> inbox(@RequestParam UUID storeId) {
        return reservationService.listInbox(storeId);
    }

    @PostMapping("/reservations/{id}/decision")
    public ReservationResponse decide(@PathVariable UUID id, @RequestBody DecisionRequest req) {
        return reservationService.decide(id, req);
    }

    @PostMapping("/reservations/{id}/proposal-response")
    public ReservationResponse proposalResponse(@PathVariable UUID id, @RequestBody ProposalResponseRequest req) {
        return reservationService.respondToProposal(id, req);
    }

    @PostMapping("/owner/slots/toggle")
    public SlotState toggleSlot(@RequestBody ToggleSlotRequest req) {
        return reservationService.toggleSlot(req);
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(@RequestParam UUID storeId) {
        return streamService.subscribe(storeId);
    }
}

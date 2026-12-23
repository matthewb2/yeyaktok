package com.yeyaktalk.dto;

import com.yeyaktalk.domain.Reservation;
import com.yeyaktalk.domain.ReservationStatus;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public class ReservationDtos {
    public static final ZoneId KST = ZoneId.of("Asia/Seoul");

    public record CreateRequest(
        UUID storeId,
        UUID customerId,
        LocalDate slotDate,
        String timeSlot,
        int guests,
        String memo
    ) {}

    public record DecisionRequest(
        UUID ownerId,
        String action, // CONFIRM | REJECT | PROPOSE
        String proposedTimeSlot
    ) {}

    public record ProposalResponseRequest(
        UUID customerId,
        String action // ACCEPT | REJECT
    ) {}

    public record ToggleSlotRequest(
        UUID storeId,
        UUID ownerId,
        LocalDate slotDate,
        String timeSlot
    ) {}

    public record ReservationResponse(
        UUID id,
        UUID storeId,
        UUID customerId,
        LocalDate slotDate,
        String timeSlot,
        String proposedTimeSlot,
        int guests,
        String memo,
        ReservationStatus status,
        OffsetDateTime createdAtKst,
        OffsetDateTime updatedAtKst
    ) {
        public static ReservationResponse from(Reservation r) {
            return new ReservationResponse(
                r.getId(),
                r.getStoreId(),
                r.getCustomerId(),
                r.getSlotDate(),
                r.getTimeSlot(),
                r.getProposedTimeSlot(),
                r.getGuests(),
                r.getMemo(),
                r.getStatus(),
                r.getCreatedAt().atZone(KST).toOffsetDateTime(),
                r.getUpdatedAt().atZone(KST).toOffsetDateTime()
            );
        }
    }

    public record StoreResponse(
        UUID id,
        UUID ownerId,
        String name,
        String category,
        int capacityPerSlot,
        boolean autoBlockOnConfirm,
        List<String> defaultSlots
    ) {}

    public record AvailabilityResponse(
        UUID storeId,
        LocalDate slotDate,
        List<SlotAvailability> slots
    ) {}

    public record SlotAvailability(
        String timeSlot,
        boolean available,
        boolean blocked,
        long confirmedCount,
        int capacity
    ) {}

    public record SlotState(
        LocalDate slotDate,
        String timeSlot,
        boolean blocked
    ) {}
}

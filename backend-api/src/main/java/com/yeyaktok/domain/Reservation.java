package com.yeyaktalk.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "reservations")
public class Reservation {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "store_id", nullable = false)
    private UUID storeId;

    @Column(name = "customer_id", nullable = false)
    private UUID customerId;

    @Column(name = "slot_date", nullable = false)
    private LocalDate slotDate;

    @Column(name = "time_slot", nullable = false, length = 5)
    private String timeSlot;

    @Column(name = "proposed_time_slot", length = 5)
    private String proposedTimeSlot;

    @Column(nullable = false)
    private int guests = 1;

    @Column(columnDefinition = "text")
    private String memo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ReservationStatus status;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Version
    @Column(nullable = false)
    private int version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    protected Reservation() {}

    public Reservation(UUID storeId, UUID customerId, LocalDate slotDate, String timeSlot,
                       int guests, String memo, Instant expiresAt) {
        this.storeId = storeId;
        this.customerId = customerId;
        this.slotDate = slotDate;
        this.timeSlot = timeSlot;
        this.guests = Math.max(1, guests);
        this.memo = memo;
        this.status = ReservationStatus.PENDING;
        this.expiresAt = expiresAt;
    }

    public void confirm() {
        this.status = ReservationStatus.CONFIRMED;
        this.updatedAt = Instant.now();
    }

    public void reject() {
        this.status = ReservationStatus.REJECTED;
        this.updatedAt = Instant.now();
    }

    public void propose(String proposedSlot) {
        this.proposedTimeSlot = proposedSlot;
        this.status = ReservationStatus.PROPOSED;
        this.updatedAt = Instant.now();
    }

    public void acceptProposal() {
        if (this.proposedTimeSlot != null) {
            this.timeSlot = this.proposedTimeSlot;
        }
        this.proposedTimeSlot = null;
        this.status = ReservationStatus.CONFIRMED;
        this.updatedAt = Instant.now();
    }

    public void rejectProposal() {
        this.proposedTimeSlot = null;
        this.status = ReservationStatus.REJECTED;
        this.updatedAt = Instant.now();
    }

    public void expire() {
        this.status = ReservationStatus.EXPIRED;
        this.updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getStoreId() { return storeId; }
    public UUID getCustomerId() { return customerId; }
    public LocalDate getSlotDate() { return slotDate; }
    public String getTimeSlot() { return timeSlot; }
    public String getProposedTimeSlot() { return proposedTimeSlot; }
    public int getGuests() { return guests; }
    public String getMemo() { return memo; }
    public ReservationStatus getStatus() { return status; }
    public Instant getExpiresAt() { return expiresAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getCreatedAt() { return createdAt; }
}

package com.yeyaktalk.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(
    name = "blocked_slots",
    uniqueConstraints = @UniqueConstraint(columnNames = {"store_id", "slot_date", "time_slot"})
)
public class BlockedSlot {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "store_id", nullable = false)
    private UUID storeId;

    @Column(name = "slot_date", nullable = false)
    private LocalDate slotDate;

    @Column(name = "time_slot", nullable = false, length = 5)
    private String timeSlot;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BlockReason reason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected BlockedSlot() {}

    public BlockedSlot(UUID storeId, LocalDate slotDate, String timeSlot, BlockReason reason) {
        this.storeId = storeId;
        this.slotDate = slotDate;
        this.timeSlot = timeSlot;
        this.reason = reason;
    }

    public UUID getId() { return id; }
    public UUID getStoreId() { return storeId; }
    public LocalDate getSlotDate() { return slotDate; }
    public String getTimeSlot() { return timeSlot; }
    public BlockReason getReason() { return reason; }
}

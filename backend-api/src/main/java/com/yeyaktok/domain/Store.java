package com.yeyaktalk.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "stores")
public class Store {
    @Id
    private UUID id;

    @Column(name = "owner_id", nullable = false)
    private UUID ownerId;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 32)
    private String category;

    @Column(name = "capacity_per_slot", nullable = false)
    private int capacityPerSlot = 1;

    @Column(name = "auto_block_on_confirm", nullable = false)
    private boolean autoBlockOnConfirm = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected Store() {}

    public Store(UUID id, UUID ownerId, String name, String category, int capacityPerSlot, boolean autoBlockOnConfirm) {
        this.id = id;
        this.ownerId = ownerId;
        this.name = name;
        this.category = category;
        this.capacityPerSlot = capacityPerSlot;
        this.autoBlockOnConfirm = autoBlockOnConfirm;
    }

    public UUID getId() { return id; }
    public UUID getOwnerId() { return ownerId; }
    public String getName() { return name; }
    public String getCategory() { return category; }
    public int getCapacityPerSlot() { return capacityPerSlot; }
    public boolean isAutoBlockOnConfirm() { return autoBlockOnConfirm; }
}

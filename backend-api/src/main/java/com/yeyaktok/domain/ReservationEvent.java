package com.yeyaktalk.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "reservation_events")
public class ReservationEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "reservation_id", nullable = false)
    private UUID reservationId;

    @Column(name = "actor_role", nullable = false, length = 16)
    private String actorRole;

    @Column(name = "event_type", nullable = false, length = 32)
    private String eventType;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected ReservationEvent() {}

    public ReservationEvent(UUID reservationId, String actorRole, String eventType) {
        this.reservationId = reservationId;
        this.actorRole = actorRole;
        this.eventType = eventType;
    }

    public Long getId() { return id; }
}

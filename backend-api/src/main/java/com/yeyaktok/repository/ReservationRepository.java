package com.yeyaktalk.repository;

import com.yeyaktalk.domain.Reservation;
import com.yeyaktalk.domain.ReservationStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ReservationRepository extends JpaRepository<Reservation, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Reservation r WHERE r.id = :id")
    Optional<Reservation> findByIdForUpdate(@Param("id") UUID id);

    long countByStoreIdAndSlotDateAndTimeSlotAndStatus(
        UUID storeId, LocalDate slotDate, String timeSlot, ReservationStatus status
    );

    List<Reservation> findAllByStoreIdAndStatusOrderByCreatedAtDesc(UUID storeId, ReservationStatus status);

    List<Reservation> findAllByStoreIdAndSlotDateOrderByCreatedAtDesc(UUID storeId, LocalDate slotDate);

    List<Reservation> findAllByStoreIdAndCustomerIdOrderByCreatedAtDesc(UUID storeId, UUID customerId);

    List<Reservation> findAllByStatusAndExpiresAtBefore(ReservationStatus status, Instant now);
}

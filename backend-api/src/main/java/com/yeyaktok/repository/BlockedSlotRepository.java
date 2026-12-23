package com.yeyaktalk.repository;

import com.yeyaktalk.domain.BlockedSlot;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BlockedSlotRepository extends JpaRepository<BlockedSlot, UUID> {
    boolean existsByStoreIdAndSlotDateAndTimeSlot(UUID storeId, LocalDate slotDate, String timeSlot);
    Optional<BlockedSlot> findByStoreIdAndSlotDateAndTimeSlot(UUID storeId, LocalDate slotDate, String timeSlot);
    List<BlockedSlot> findAllByStoreIdAndSlotDate(UUID storeId, LocalDate slotDate);
}

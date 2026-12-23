package com.yeyaktalk.repository;

import com.yeyaktalk.domain.ReservationEvent;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReservationEventRepository extends JpaRepository<ReservationEvent, Long> {}

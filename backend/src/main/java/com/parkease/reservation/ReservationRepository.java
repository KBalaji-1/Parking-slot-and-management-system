package com.parkease.reservation;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    long countByParkingLotIdAndStatusAndStartsAtLessThanAndEndsAtGreaterThan(
            Long parkingLotId,
            ReservationStatus status,
            java.time.LocalDateTime requestedEnd,
            java.time.LocalDateTime requestedStart);
}

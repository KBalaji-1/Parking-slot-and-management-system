package com.parkease.reservation;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    List<Reservation> findAllByVehiclePlateIgnoreCaseOrderByStartsAtDesc(String vehiclePlate);

    long countByParkingLotIdAndStatusAndStartsAtLessThanAndEndsAtGreaterThan(
            Long parkingLotId,
            ReservationStatus status,
            java.time.LocalDateTime requestedEnd,
            java.time.LocalDateTime requestedStart);
}

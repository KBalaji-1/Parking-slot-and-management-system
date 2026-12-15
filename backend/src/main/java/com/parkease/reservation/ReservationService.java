package com.parkease.reservation;

import com.parkease.parking.ParkingLot;
import com.parkease.parking.ParkingLotRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class ReservationService {

    private final ParkingLotRepository parkingLotRepository;
    private final ReservationRepository reservationRepository;

    public ReservationService(ParkingLotRepository parkingLotRepository,
                              ReservationRepository reservationRepository) {
        this.parkingLotRepository = parkingLotRepository;
        this.reservationRepository = reservationRepository;
    }

    @Transactional
    public ReservationResponse create(CreateReservationRequest request) {
        if (!request.startsAt().isBefore(request.endsAt())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "The end time must be later than the start time.");
        }

        ParkingLot lot = parkingLotRepository.findByIdForUpdate(request.parkingLotId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Parking facility not found."));
        long reserved = reservationRepository
                .countByParkingLotIdAndStatusAndStartsAtLessThanAndEndsAtGreaterThan(
                        lot.getId(), ReservationStatus.ACTIVE, request.endsAt(), request.startsAt());
        if (reserved >= lot.getTotalSpaces()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "No spaces are available for the selected time.");
        }

        long seconds = Duration.between(request.startsAt(), request.endsAt()).getSeconds();
        BigDecimal amount = lot.getHourlyRate()
                .multiply(BigDecimal.valueOf(seconds))
                .divide(BigDecimal.valueOf(3600), 2, RoundingMode.HALF_UP)
                .max(new BigDecimal("0.01"));
        Reservation reservation = reservationRepository.save(new Reservation(
                lot, request.customerName().trim(), request.vehiclePlate().trim().toUpperCase(),
                request.startsAt(), request.endsAt(), amount));
        return toResponse(reservation);
    }

    @Transactional(readOnly = true)
    public List<ReservationResponse> findByVehiclePlate(String vehiclePlate) {
        if (vehiclePlate == null || vehiclePlate.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a vehicle plate to find bookings.");
        }
        return reservationRepository.findAllByVehiclePlateIgnoreCaseOrderByStartsAtDesc(vehiclePlate.trim())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public ReservationResponse cancel(Long reservationId) {
        Reservation reservation = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Reservation not found."));
        parkingLotRepository.findByIdForUpdate(reservation.getParkingLot().getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Parking facility not found."));
        if (reservation.getStatus() == ReservationStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This reservation has already been cancelled.");
        }
        if (!reservation.getEndsAt().isAfter(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Completed reservations cannot be cancelled.");
        }
        reservation.cancel();
        return toResponse(reservation);
    }

    private ReservationResponse toResponse(Reservation reservation) {
        ReservationStatus status = reservation.getStatus();
        if (status == ReservationStatus.ACTIVE && !reservation.getEndsAt().isAfter(LocalDateTime.now())) {
            status = ReservationStatus.COMPLETED;
        }
        return new ReservationResponse(
                reservation.getId(),
                reservation.getParkingLot().getName(),
                reservation.getParkingLot().getAddress(),
                reservation.getParkingLot().getCity(),
                reservation.getVehiclePlate(),
                reservation.getStartsAt(),
                reservation.getEndsAt(),
                reservation.getTotalAmount(),
                status);
    }
}

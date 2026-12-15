package com.parkease.parking;

import com.parkease.reservation.ReservationRepository;
import com.parkease.reservation.ReservationStatus;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class ParkingLotService {

    private final ParkingLotRepository parkingLotRepository;
    private final ReservationRepository reservationRepository;

    public ParkingLotService(ParkingLotRepository parkingLotRepository,
                             ReservationRepository reservationRepository) {
        this.parkingLotRepository = parkingLotRepository;
        this.reservationRepository = reservationRepository;
    }

    public List<ParkingLotResponse> findAvailable(LocalDateTime startsAt, LocalDateTime endsAt) {
        validateTimeRange(startsAt, endsAt);
        return parkingLotRepository.findAllByOrderByCityAscNameAsc().stream()
                .map(lot -> toResponse(lot, startsAt, endsAt))
                .toList();
    }

    ParkingLotResponse toResponse(ParkingLot lot, LocalDateTime startsAt, LocalDateTime endsAt) {
        long reserved = reservationRepository
                .countByParkingLotIdAndStatusAndStartsAtLessThanAndEndsAtGreaterThan(
                        lot.getId(), ReservationStatus.ACTIVE, endsAt, startsAt);
        int available = (int) Math.max(0L, (long) lot.getTotalSpaces() - reserved);
        return new ParkingLotResponse(
                lot.getId(), lot.getName(), lot.getAddress(), lot.getCity(), lot.getHourlyRate(),
                lot.getTotalSpaces(), available, lot.getAccessibleSpaces(), lot.getEvChargingSpaces());
    }

    static void validateTimeRange(LocalDateTime startsAt, LocalDateTime endsAt) {
        if (startsAt == null || endsAt == null || !startsAt.isBefore(endsAt)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "The end time must be later than the start time.");
        }
    }
}

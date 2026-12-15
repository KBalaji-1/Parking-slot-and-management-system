package com.parkease.parking;

import com.parkease.reservation.ReservationRepository;
import com.parkease.reservation.ReservationStatus;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ParkingLotServiceTest {

    @Test
    void reportsRemainingSpacesForRequestedWindow() {
        ParkingLotRepository lots = mock(ParkingLotRepository.class);
        ReservationRepository reservations = mock(ReservationRepository.class);
        ParkingLot lot = new ParkingLot("Station Garage", "12 Market Street", "San Francisco",
                new BigDecimal("6.50"), 10, 1, 2);
        LocalDateTime startsAt = LocalDateTime.of(2026, 12, 15, 10, 0);
        LocalDateTime endsAt = startsAt.plusHours(2);
        when(lots.findAllByOrderByCityAscNameAsc()).thenReturn(List.of(lot));
        when(reservations.countByParkingLotIdAndStatusAndStartsAtLessThanAndEndsAtGreaterThan(
                lot.getId(), ReservationStatus.ACTIVE, endsAt, startsAt)).thenReturn(3L);

        List<ParkingLotResponse> result = new ParkingLotService(lots, reservations)
                .findAvailable(startsAt, endsAt);

        assertEquals(7, result.get(0).availableSpaces());
    }

    @Test
    void rejectsEmptyOrReversedTimeRange() {
        ParkingLotRepository lots = mock(ParkingLotRepository.class);
        ReservationRepository reservations = mock(ReservationRepository.class);
        LocalDateTime startsAt = LocalDateTime.of(2026, 12, 15, 10, 0);

        assertThrows(ResponseStatusException.class,
                () -> new ParkingLotService(lots, reservations).findAvailable(startsAt, startsAt));
    }
}

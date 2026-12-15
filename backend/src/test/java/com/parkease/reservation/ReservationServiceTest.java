package com.parkease.reservation;

import com.parkease.parking.ParkingLot;
import com.parkease.parking.ParkingLotRepository;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ReservationServiceTest {

    @Test
    void createsReservationAndCalculatesProratedPrice() {
        ParkingLotRepository lots = mock(ParkingLotRepository.class);
        ReservationRepository reservations = mock(ReservationRepository.class);
        ParkingLot lot = new ParkingLot("Station Garage", "12 Market Street", "San Francisco",
                new BigDecimal("6.50"), 10, 1, 2);
        LocalDateTime startsAt = LocalDateTime.of(2026, 12, 16, 10, 0);
        CreateReservationRequest request = new CreateReservationRequest(
                1L, " Alex ", "abc-123", startsAt, startsAt.plusMinutes(10));
        when(lots.findByIdForUpdate(1L)).thenReturn(Optional.of(lot));
        when(reservations.countByParkingLotIdAndStatusAndStartsAtLessThanAndEndsAtGreaterThan(
                null, ReservationStatus.ACTIVE, request.endsAt(), request.startsAt())).thenReturn(0L);
        when(reservations.save(any(Reservation.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ReservationResponse response = new ReservationService(lots, reservations).create(request);

        assertEquals("Station Garage", response.parkingLotName());
        assertEquals("ABC-123", response.vehiclePlate());
        assertEquals(new BigDecimal("1.08"), response.totalAmount());
        assertEquals(ReservationStatus.ACTIVE, response.status());
    }

    @Test
    void rejectsReservationWhenAllSpacesAreTaken() {
        ParkingLotRepository lots = mock(ParkingLotRepository.class);
        ReservationRepository reservations = mock(ReservationRepository.class);
        ParkingLot lot = new ParkingLot("Station Garage", "12 Market Street", "San Francisco",
                new BigDecimal("6.50"), 1, 0, 0);
        LocalDateTime startsAt = LocalDateTime.of(2026, 12, 16, 10, 0);
        CreateReservationRequest request = new CreateReservationRequest(
                1L, "Alex", "ABC-123", startsAt, startsAt.plusHours(1));
        when(lots.findByIdForUpdate(1L)).thenReturn(Optional.of(lot));
        when(reservations.countByParkingLotIdAndStatusAndStartsAtLessThanAndEndsAtGreaterThan(
                null, ReservationStatus.ACTIVE, request.endsAt(), request.startsAt())).thenReturn(1L);

        assertThrows(ResponseStatusException.class,
                () -> new ReservationService(lots, reservations).create(request));
        verify(reservations, never()).save(any(Reservation.class));
    }
}

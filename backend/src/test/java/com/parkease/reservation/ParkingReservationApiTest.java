package com.parkease.reservation;

import com.parkease.parking.ParkingLotResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

import java.time.LocalDateTime;
import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "spring.datasource.url=jdbc:h2:mem:parkease-test;DB_CLOSE_DELAY=-1")
class ParkingReservationApiTest {

    @Autowired
    private TestRestTemplate restTemplate;

    @Test
    void reservationUsesAndReleasesCapacity() {
        LocalDateTime startsAt = LocalDateTime.of(2030, 6, 1, 10, 0);
        LocalDateTime endsAt = startsAt.plusHours(2);
        ParkingLotResponse[] before = getLots(startsAt, endsAt);
        ParkingLotResponse lot = before[0];
        int initialAvailability = lot.availableSpaces();

        CreateReservationRequest request = new CreateReservationRequest(
                lot.id(), "Alex", "abc-123", startsAt, endsAt);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setOrigin("http://127.0.0.1:5173");
        ResponseEntity<ReservationResponse> created = restTemplate.postForEntity(
                "/api/reservations", new HttpEntity<>(request, headers), ReservationResponse.class);

        assertEquals(HttpStatus.OK, created.getStatusCode());
        assertNotNull(created.getBody());
        assertEquals("ABC-123", created.getBody().vehiclePlate());
        assertEquals(initialAvailability - 1, findLot(getLots(startsAt, endsAt), lot.id()).availableSpaces());

        ResponseEntity<ReservationResponse> cancelled = restTemplate.postForEntity(
                "/api/reservations/" + created.getBody().reservationId() + "/cancel",
                null,
                ReservationResponse.class);

        assertEquals(HttpStatus.OK, cancelled.getStatusCode());
        assertEquals(ReservationStatus.CANCELLED, cancelled.getBody().status());
        assertEquals(initialAvailability, findLot(getLots(startsAt, endsAt), lot.id()).availableSpaces());
    }

    @Test
    void availabilityRejectsInvalidTimeRange() {
        LocalDateTime time = LocalDateTime.of(2030, 6, 1, 10, 0);

        ResponseEntity<String> response = restTemplate.getForEntity(
                "/api/parking-lots?startsAt={startsAt}&endsAt={endsAt}",
                String.class,
                time,
                time);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }

    @Test
    void bookingLookupSeparatesCompletedAndOngoingReservations() {
        LocalDateTime now = LocalDateTime.now().withNano(0);
        createReservation("LOOKUP-123", now.minusHours(3), now.minusHours(2));
        createReservation("lookup-123", now.plusHours(1), now.plusHours(2));

        ResponseEntity<ReservationResponse[]> response = restTemplate.getForEntity(
                "/api/reservations?vehiclePlate={vehiclePlate}",
                ReservationResponse[].class,
                "LOOKUP-123");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(Arrays.stream(response.getBody())
                .anyMatch(reservation -> reservation.status() == ReservationStatus.COMPLETED));
        assertTrue(Arrays.stream(response.getBody())
                .anyMatch(reservation -> reservation.status() == ReservationStatus.ACTIVE));
        assertTrue(Arrays.stream(response.getBody())
                .allMatch(reservation -> !reservation.parkingLotAddress().isBlank()));
        ReservationResponse completed = Arrays.stream(response.getBody())
                .filter(reservation -> reservation.status() == ReservationStatus.COMPLETED)
                .findFirst()
                .orElseThrow();
        ResponseEntity<String> cancellation = restTemplate.postForEntity(
                "/api/reservations/{id}/cancel", null, String.class, completed.reservationId());
        assertEquals(HttpStatus.CONFLICT, cancellation.getStatusCode());
    }

    private ReservationResponse createReservation(
            String vehiclePlate, LocalDateTime startsAt, LocalDateTime endsAt) {
        CreateReservationRequest request = new CreateReservationRequest(
                1L, "Alex", vehiclePlate, startsAt, endsAt);
        ResponseEntity<ReservationResponse> response = restTemplate.postForEntity(
                "/api/reservations", request, ReservationResponse.class);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        return response.getBody();
    }

    private ParkingLotResponse[] getLots(LocalDateTime startsAt, LocalDateTime endsAt) {
        ResponseEntity<ParkingLotResponse[]> response = restTemplate.getForEntity(
                "/api/parking-lots?startsAt={startsAt}&endsAt={endsAt}",
                ParkingLotResponse[].class,
                startsAt,
                endsAt);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().length > 0);
        return response.getBody();
    }

    private ParkingLotResponse findLot(ParkingLotResponse[] lots, Long id) {
        return java.util.Arrays.stream(lots)
                .filter(lot -> lot.id().equals(id))
                .findFirst()
                .orElseThrow();
    }
}

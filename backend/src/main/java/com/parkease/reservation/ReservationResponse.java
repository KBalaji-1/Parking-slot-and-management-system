package com.parkease.reservation;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ReservationResponse(
        Long reservationId,
        String parkingLotName,
        String parkingLotAddress,
        String parkingLotCity,
        String vehiclePlate,
        LocalDateTime startsAt,
        LocalDateTime endsAt,
        BigDecimal totalAmount,
        ReservationStatus status) {
}

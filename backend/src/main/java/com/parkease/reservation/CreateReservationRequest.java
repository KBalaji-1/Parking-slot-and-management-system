package com.parkease.reservation;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public record CreateReservationRequest(
        @NotNull Long parkingLotId,
        @NotBlank @Size(max = 100) String customerName,
        @NotBlank @Size(max = 20) String vehiclePlate,
        @NotNull LocalDateTime startsAt,
        @NotNull LocalDateTime endsAt) {
}

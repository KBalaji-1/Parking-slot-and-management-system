package com.parkease.parking;

import java.math.BigDecimal;

public record ParkingLotResponse(
        Long id,
        String name,
        String address,
        String city,
        BigDecimal hourlyRate,
        int totalSpaces,
        int availableSpaces,
        int accessibleSpaces,
        int evChargingSpaces) {
}

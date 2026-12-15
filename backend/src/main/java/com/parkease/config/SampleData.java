package com.parkease.config;

import com.parkease.parking.ParkingLot;
import com.parkease.parking.ParkingLotRepository;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Configuration
public class SampleData {

    private static final List<SampleLot> SAMPLE_LOTS = List.of(
            new SampleLot("Central Station Garage", "MG Road Metro Parking",
                    "Mahatma Gandhi Road, Bengaluru, Karnataka", "Bengaluru",
                    new BigDecimal("40.00"), 82, 6, 12),
            new SampleLot("Harbor Point Parking", "Connaught Place Parking",
                    "Rajiv Chowk, Connaught Place, Delhi", "Delhi",
                    new BigDecimal("50.00"), 96, 8, 10),
            new SampleLot("Civic Center Parkade", "Bandra Kurla Complex Parking",
                    "Bandra Kurla Complex, Mumbai, Maharashtra", "Mumbai",
                    new BigDecimal("60.00"), 120, 10, 16),
            new SampleLot(null, "T. Nagar Parking",
                    "Thyagaraya Road, T. Nagar, Chennai, Tamil Nadu", "Chennai",
                    new BigDecimal("35.00"), 70, 5, 8),
            new SampleLot(null, "HITEC City Parking",
                    "Madhapur, Hyderabad, Telangana", "Hyderabad",
                    new BigDecimal("40.00"), 90, 6, 12),
            new SampleLot(null, "Salt Lake Sector V Parking",
                    "Sector V, Bidhannagar, Kolkata, West Bengal", "Kolkata",
                    new BigDecimal("30.00"), 64, 4, 6),
            new SampleLot(null, "MI Road Parking",
                    "Mirza Ismail Road, Jaipur, Rajasthan", "Jaipur",
                    new BigDecimal("30.00"), 55, 4, 6),
            new SampleLot(null, "Hazratganj Parking",
                    "Hazratganj, Lucknow, Uttar Pradesh", "Lucknow",
                    new BigDecimal("30.00"), 60, 4, 8));

    @Bean
    ApplicationRunner seedParkingLots(ParkingLotRepository repository) {
        return args -> {
            Map<String, ParkingLot> lotsByName = new HashMap<>();
            repository.findAll().forEach(lot -> lotsByName.putIfAbsent(lot.getName(), lot));

            for (SampleLot sample : SAMPLE_LOTS) {
                ParkingLot lot = lotsByName.get(sample.name());
                if (lot == null && sample.legacyName() != null) {
                    lot = lotsByName.get(sample.legacyName());
                }
                if (lot == null) {
                    lot = new ParkingLot(sample.name(), sample.address(), sample.city(),
                            sample.hourlyRate(), sample.totalSpaces(),
                            sample.accessibleSpaces(), sample.evChargingSpaces());
                } else {
                    lot.updateDetails(sample.name(), sample.address(), sample.city(),
                            sample.hourlyRate(), sample.totalSpaces(),
                            sample.accessibleSpaces(), sample.evChargingSpaces());
                }
                lotsByName.put(sample.name(), repository.save(lot));
            }
        };
    }

    private record SampleLot(
            String legacyName,
            String name,
            String address,
            String city,
            BigDecimal hourlyRate,
            int totalSpaces,
            int accessibleSpaces,
            int evChargingSpaces) {
    }
}

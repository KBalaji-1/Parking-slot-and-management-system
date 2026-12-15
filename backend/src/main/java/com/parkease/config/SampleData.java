package com.parkease.config;

import com.parkease.parking.ParkingLot;
import com.parkease.parking.ParkingLotRepository;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.math.BigDecimal;

@Configuration
public class SampleData {

    @Bean
    ApplicationRunner seedParkingLots(ParkingLotRepository repository) {
        return args -> {
            if (repository.count() == 0) {
                repository.save(new ParkingLot("Central Station Garage", "12 Market Street",
                        "San Francisco", new BigDecimal("6.50"), 48, 4, 8));
                repository.save(new ParkingLot("Harbor Point Parking", "85 Bay Avenue",
                        "San Francisco", new BigDecimal("4.75"), 32, 2, 6));
                repository.save(new ParkingLot("Civic Center Parkade", "200 Grove Street",
                        "San Francisco", new BigDecimal("5.25"), 60, 5, 4));
            }
        };
    }
}

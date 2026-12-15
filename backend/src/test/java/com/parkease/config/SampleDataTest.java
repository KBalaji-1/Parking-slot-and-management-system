package com.parkease.config;

import com.parkease.parking.ParkingLot;
import com.parkease.parking.ParkingLotRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.boot.DefaultApplicationArguments;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SampleDataTest {

    @Test
    void seedsMajorIndianCitiesForAnEmptyDatabase() throws Exception {
        ParkingLotRepository repository = mock(ParkingLotRepository.class);
        when(repository.findAll()).thenReturn(List.of());
        when(repository.save(any(ParkingLot.class))).thenAnswer(invocation -> invocation.getArgument(0));
        ArgumentCaptor<ParkingLot> savedLots = ArgumentCaptor.forClass(ParkingLot.class);

        new SampleData().seedParkingLots(repository).run(new DefaultApplicationArguments());

        verify(repository, times(8)).save(savedLots.capture());
        assertEquals(Set.of("Bengaluru", "Delhi", "Mumbai", "Chennai",
                        "Hyderabad", "Kolkata", "Jaipur", "Lucknow"),
                savedLots.getAllValues().stream()
                        .map(ParkingLot::getCity)
                        .collect(Collectors.toSet()));
    }

    @Test
    void migratesExistingSampleLotsInPlace() throws Exception {
        ParkingLot bengaluru = new ParkingLot("Central Station Garage", "12 Market Street",
                "San Francisco", new BigDecimal("6.50"), 48, 4, 8);
        ParkingLot delhi = new ParkingLot("Harbor Point Parking", "85 Bay Avenue",
                "San Francisco", new BigDecimal("4.75"), 32, 2, 6);
        ParkingLot mumbai = new ParkingLot("Civic Center Parkade", "200 Grove Street",
                "San Francisco", new BigDecimal("5.25"), 60, 5, 4);
        ParkingLotRepository repository = mock(ParkingLotRepository.class);
        when(repository.findAll()).thenReturn(List.of(bengaluru, delhi, mumbai));
        when(repository.save(any(ParkingLot.class))).thenAnswer(invocation -> invocation.getArgument(0));

        new SampleData().seedParkingLots(repository).run(new DefaultApplicationArguments());

        assertEquals("Bengaluru", bengaluru.getCity());
        assertEquals("MG Road Metro Parking", bengaluru.getName());
        assertEquals("Delhi", delhi.getCity());
        assertEquals("Mumbai", mumbai.getCity());
        verify(repository, times(8)).save(any(ParkingLot.class));
    }
}

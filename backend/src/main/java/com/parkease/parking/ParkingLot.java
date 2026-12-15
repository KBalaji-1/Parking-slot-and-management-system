package com.parkease.parking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;

@Entity
@Table(name = "parking_lots")
public class ParkingLot {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String address;

    @Column(nullable = false)
    private String city;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal hourlyRate;

    @Column(nullable = false)
    private int totalSpaces;

    @Column(nullable = false)
    private int accessibleSpaces;

    @Column(nullable = false)
    private int evChargingSpaces;

    protected ParkingLot() {
    }

    public ParkingLot(String name, String address, String city, BigDecimal hourlyRate,
                      int totalSpaces, int accessibleSpaces, int evChargingSpaces) {
        this.name = name;
        this.address = address;
        this.city = city;
        this.hourlyRate = hourlyRate;
        this.totalSpaces = totalSpaces;
        this.accessibleSpaces = accessibleSpaces;
        this.evChargingSpaces = evChargingSpaces;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getAddress() {
        return address;
    }

    public String getCity() {
        return city;
    }

    public BigDecimal getHourlyRate() {
        return hourlyRate;
    }

    public int getTotalSpaces() {
        return totalSpaces;
    }

    public int getAccessibleSpaces() {
        return accessibleSpaces;
    }

    public int getEvChargingSpaces() {
        return evChargingSpaces;
    }

    public void updateDetails(String name, String address, String city, BigDecimal hourlyRate,
                              int totalSpaces, int accessibleSpaces, int evChargingSpaces) {
        this.name = name;
        this.address = address;
        this.city = city;
        this.hourlyRate = hourlyRate;
        this.totalSpaces = totalSpaces;
        this.accessibleSpaces = accessibleSpaces;
        this.evChargingSpaces = evChargingSpaces;
    }
}

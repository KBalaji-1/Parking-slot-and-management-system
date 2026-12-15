package com.parkease.parking;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ParkingLotRepository extends JpaRepository<ParkingLot, Long> {

    List<ParkingLot> findAllByOrderByCityAscNameAsc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select lot from ParkingLot lot where lot.id = :id")
    Optional<ParkingLot> findByIdForUpdate(@Param("id") Long id);
}

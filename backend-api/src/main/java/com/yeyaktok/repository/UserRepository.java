package com.yeyaktalk.repository;

import com.yeyaktalk.domain.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long>, JpaSpecificationExecutor<User> {
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);
    boolean existsByName(String name);

    @Query(value = "SELECT * FROM users WHERE extra ->> 'providerAccountId' = :providerAccountId LIMIT 1", nativeQuery = true)
    Optional<User> findByProviderAccountId(@Param("providerAccountId") String providerAccountId);
}

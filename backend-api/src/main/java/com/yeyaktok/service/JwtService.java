package com.yeyaktalk.service;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Map;

@Service
public class JwtService {
    private final SecretKey key;
    private final String issuer;

    public JwtService(
        @Value("${yeyaktalk.jwt.secret:yeyaktalk-dev-secret-change-me-please-32bytes-minimum}") String secret,
        @Value("${yeyaktalk.jwt.issuer:YEYAKTALK}") String issuer
    ) {
        // ensure minimum length for HS256
        String padded = secret.length() < 32 ? secret + "0".repeat(32 - secret.length()) : secret;
        this.key = Keys.hmacShaKeyFor(padded.getBytes(StandardCharsets.UTF_8));
        this.issuer = issuer;
    }

    public String createAccessToken(Long userId, String type, String expiresIn) {
        Duration ttl = parseDuration(expiresIn, Duration.ofDays(1));
        Instant now = Instant.now();
        return Jwts.builder()
            .claims(Map.of("_id", userId, "type", type))
            .issuer(issuer)
            .issuedAt(Date.from(now))
            .expiration(Date.from(now.plus(ttl)))
            .signWith(key)
            .compact();
    }

    public String createRefreshToken(Long userId, String expiresIn) {
        Duration ttl = parseDuration(expiresIn, Duration.ofDays(30));
        Instant now = Instant.now();
        return Jwts.builder()
            .claim("_id", userId)
            .issuer(issuer)
            .issuedAt(Date.from(now))
            .expiration(Date.from(now.plus(ttl)))
            .signWith(key)
            .compact();
    }

    public static Duration parseDuration(String value, Duration fallback) {
        if (value == null || value.isBlank()) return fallback;
        String v = value.trim().toLowerCase();
        try {
            if (v.endsWith("d")) return Duration.ofDays(Long.parseLong(v.substring(0, v.length() - 1)));
            if (v.endsWith("h")) return Duration.ofHours(Long.parseLong(v.substring(0, v.length() - 1)));
            if (v.endsWith("m")) return Duration.ofMinutes(Long.parseLong(v.substring(0, v.length() - 1)));
            if (v.endsWith("s")) return Duration.ofSeconds(Long.parseLong(v.substring(0, v.length() - 1)));
            return Duration.ofDays(Long.parseLong(v));
        } catch (Exception e) {
            return fallback;
        }
    }
}

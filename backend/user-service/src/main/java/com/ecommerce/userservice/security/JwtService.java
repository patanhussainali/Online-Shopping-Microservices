package com.ecommerce.userservice.security;

import com.ecommerce.userservice.entity.User;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

@Service
public class JwtService {

    public record TokenClaims(Long userId, String email, String role, int tokenVersion, Instant expiresAt) {}
    public record IssuedToken(String token, Instant expiresAt, long ttlSeconds) {}

    private static final String HEADER_JSON = "{\"alg\":\"HS256\",\"typ\":\"JWT\"}";
    private static final Base64.Encoder URL_ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder URL_DECODER = Base64.getUrlDecoder();

    private final byte[] secretKey;
    private final String issuer;
    private final long accessTtlSeconds;
    private final long rememberTtlSeconds;
    private final ObjectMapper objectMapper;

    public JwtService(
        @Value("${jwt.secret:}") String secret,
        @Value("${jwt.issuer:kingmix-user-service}") String issuer,
        @Value("${jwt.access-ttl-seconds:3600}") long accessTtlSeconds,
        @Value("${jwt.remember-ttl-seconds:604800}") long rememberTtlSeconds,
        ObjectMapper objectMapper
    ) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("JWT_SECRET environment variable must be configured.");
        }
        byte[] decoded = decodeSecret(secret);
        if (decoded.length < 32) {
            throw new IllegalStateException("JWT_SECRET must be at least 32 bytes for HS256.");
        }
        this.secretKey = decoded;
        this.issuer = issuer;
        this.accessTtlSeconds = accessTtlSeconds;
        this.rememberTtlSeconds = rememberTtlSeconds;
        this.objectMapper = objectMapper;
    }

    public IssuedToken issue(User user, boolean rememberMe) {
        long ttl = rememberMe ? rememberTtlSeconds : accessTtlSeconds;
        Instant now = Instant.now();
        Instant expiresAt = now.plusSeconds(ttl);
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("iss", issuer);
            payload.put("sub", String.valueOf(user.getId()));
            payload.put("email", user.getEmail());
            payload.put("role", user.getRole());
            payload.put("tv", user.getTokenVersion());
            payload.put("iat", now.getEpochSecond());
            payload.put("exp", expiresAt.getEpochSecond());

            String headerPart = URL_ENCODER.encodeToString(HEADER_JSON.getBytes(StandardCharsets.UTF_8));
            String payloadPart = URL_ENCODER.encodeToString(objectMapper.writeValueAsBytes(payload));
            String signingInput = headerPart + "." + payloadPart;
            String signaturePart = URL_ENCODER.encodeToString(sign(signingInput));
            return new IssuedToken(signingInput + "." + signaturePart, expiresAt, ttl);
        } catch (Exception e) {
            throw new IllegalStateException("Unable to generate authentication token", e);
        }
    }

    public Optional<TokenClaims> parseAndValidate(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        String[] parts = token.split("\\.");
        if (parts.length != 3) {
            return Optional.empty();
        }
        try {
            String signingInput = parts[0] + "." + parts[1];
            byte[] providedSig = URL_DECODER.decode(parts[2]);
            byte[] expectedSig = sign(signingInput);
            if (!MessageDigest.isEqual(providedSig, expectedSig)) {
                return Optional.empty();
            }
            JsonNode header = objectMapper.readTree(URL_DECODER.decode(parts[0]));
            if (!"HS256".equals(header.path("alg").asText())) {
                return Optional.empty();
            }
            JsonNode payload = objectMapper.readTree(URL_DECODER.decode(parts[1]));
            if (!issuer.equals(payload.path("iss").asText())) {
                return Optional.empty();
            }
            long expEpoch = payload.path("exp").asLong(0);
            Instant expiresAt = Instant.ofEpochSecond(expEpoch);
            if (!expiresAt.isAfter(Instant.now())) {
                return Optional.empty();
            }
            long userId = Long.parseLong(payload.path("sub").asText());
            String email = payload.path("email").asText("");
            String role = payload.path("role").asText("CUSTOMER");
            int tokenVersion = payload.path("tv").asInt(-1);
            if (tokenVersion < 0) {
                return Optional.empty();
            }
            return Optional.of(new TokenClaims(userId, email, role, tokenVersion, expiresAt));
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    private byte[] sign(String input) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secretKey, "HmacSHA256"));
        return mac.doFinal(input.getBytes(StandardCharsets.UTF_8));
    }

    private byte[] decodeSecret(String secret) {
        try {
            return Base64.getDecoder().decode(secret.trim());
        } catch (IllegalArgumentException ignored) {
            return secret.getBytes(StandardCharsets.UTF_8);
        }
    }
}

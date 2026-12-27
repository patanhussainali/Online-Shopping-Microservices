package com.ecommerce.userservice.dto;

import java.time.Instant;

public record AuthResponse(
    boolean authenticated,
    UserResponse user,
    Instant expiresAt
) {}

package com.ecommerce.userservice.dto;

import com.ecommerce.userservice.entity.User;
import java.time.Instant;

public record UserResponse(
    Long id,
    String fullName,
    String email,
    String phoneNumber,
    String address,
    String role,
    boolean active,
    Instant createdAt
) {
    public static UserResponse from(User user) {
        return new UserResponse(
            user.getId(),
            user.getFullName(),
            user.getEmail(),
            user.getPhoneNumber(),
            user.getAddress(),
            user.getRole(),
            user.isActive(),
            user.getCreatedAt()
        );
    }
}

package com.ecommerce.orderservice.dto;

import jakarta.validation.constraints.*;

public record OrderItemRequest(@NotNull @Positive Long productId,
                               @NotNull @Min(1) @Max(1000000) Integer quantity) {}

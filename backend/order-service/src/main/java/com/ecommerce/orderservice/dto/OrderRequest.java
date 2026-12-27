package com.ecommerce.orderservice.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;

public record OrderRequest(@NotNull @Positive Long userId,
                           @NotEmpty @Size(max = 100) List<@NotNull @Valid OrderItemRequest> items) {}

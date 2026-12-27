package com.ecommerce.product.dto;

import com.ecommerce.product.entity.Product;
import java.math.BigDecimal;
import java.time.Instant;

public record ProductResponse(Long id, String name, String description, BigDecimal price,
                              int quantity, Instant createdDate) {
    public static ProductResponse from(Product product) {
        return new ProductResponse(product.getId(), product.getName(), product.getDescription(),
            product.getPrice(), product.getQuantity(), product.getCreatedDate());
    }
}

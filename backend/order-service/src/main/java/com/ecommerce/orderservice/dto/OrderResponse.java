package com.ecommerce.orderservice.dto;

import com.ecommerce.orderservice.entity.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record OrderResponse(Long id, Long userId, BigDecimal totalAmount, OrderStatus orderStatus,
                            Instant createdAt, Instant updatedAt, List<Item> items) {
    public record Item(Long id, Long productId, String productName, int quantity,
                       BigDecimal unitPrice, BigDecimal subtotal) {
        static Item from(OrderItem item) {
            return new Item(item.getId(), item.getProductId(), item.getProductName(),
                item.getQuantity(), item.getUnitPrice(), item.getSubtotal());
        }
    }
    public static OrderResponse from(Order order) {
        return new OrderResponse(order.getId(), order.getUserId(), order.getTotalAmount(),
            order.getOrderStatus(), order.getCreatedAt(), order.getUpdatedAt(),
            order.getItems().stream().map(Item::from).toList());
    }
}

package com.ecommerce.orderservice.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "orders")
public class Order {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id", nullable = false)
    private Long userId;
    @Column(name = "total_amount", nullable = false, precision = 24, scale = 2)
    private BigDecimal totalAmount;
    @Enumerated(EnumType.STRING)
    @Column(name = "order_status", nullable = false, length = 20)
    private OrderStatus orderStatus;
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    private List<OrderItem> items = new ArrayList<>();

    protected Order() {}
    public Order(Long userId) { this.userId = userId; this.orderStatus = OrderStatus.PLACED; }
    @PrePersist void initialize() { createdAt = Instant.now(); updatedAt = createdAt; }
    @PreUpdate void touch() { updatedAt = Instant.now(); }
    public void replaceItems(List<OrderItem> replacements, BigDecimal total) {
        items.clear();
        replacements.forEach(item -> { item.attach(this); items.add(item); });
        totalAmount = total;
        updatedAt = Instant.now();
    }
    public void changeStatus(OrderStatus status) { orderStatus = status; }
    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public BigDecimal getTotalAmount() { return totalAmount; }
    public OrderStatus getOrderStatus() { return orderStatus; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public List<OrderItem> getItems() { return items; }
}

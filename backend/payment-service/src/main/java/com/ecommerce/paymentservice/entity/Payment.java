package com.ecommerce.paymentservice.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "payments", uniqueConstraints = {
    @UniqueConstraint(name = "uk_payments_order", columnNames = "order_id"),
    @UniqueConstraint(name = "uk_payments_reference", columnNames = "payment_reference")
})
public class Payment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "payment_reference", nullable = false, length = 50)
    private String paymentReference;
    @Column(name = "order_id", nullable = false)
    private Long orderId;
    @Column(name = "user_id", nullable = false)
    private Long userId;
    @Column(nullable = false, precision = 24, scale = 2)
    private BigDecimal amount;
    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 20)
    private PaymentMethod paymentMethod;
    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 20)
    private PaymentStatus paymentStatus;
    @Column(name = "transaction_id", length = 50)
    private String transactionId;
    @Column(name = "failure_reason", length = 255)
    private String failureReason;
    @Column(name = "refund_reference", length = 50)
    private String refundReference;
    @Column(name = "refunded_at")
    private Instant refundedAt;
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Payment() {}
    public Payment(Long orderId, Long userId, BigDecimal amount, PaymentMethod method) {
        this.orderId = orderId; this.userId = userId; this.amount = amount;
        this.paymentMethod = method; this.paymentStatus = PaymentStatus.PENDING;
        this.paymentReference = "PAY-" + UUID.randomUUID();
    }
    @PrePersist void initialize() { createdAt = Instant.now(); updatedAt = createdAt; }
    @PreUpdate void touch() { updatedAt = Instant.now(); }
    public void complete(SimulationOutcome outcome) {
        if (paymentStatus != PaymentStatus.PENDING) throw new IllegalStateException("Payment is not pending");
        if (outcome == SimulationOutcome.SUCCESS) {
            paymentStatus = PaymentStatus.SUCCESS;
            transactionId = "TXN-" + UUID.randomUUID();
        } else {
            paymentStatus = PaymentStatus.FAILED;
            failureReason = "Simulated payment failure";
        }
    }
    public void refund() {
        if (paymentStatus != PaymentStatus.SUCCESS) throw new IllegalStateException("Payment is not successful");
        paymentStatus = PaymentStatus.REFUNDED;
        refundReference = "REF-" + UUID.randomUUID();
        refundedAt = Instant.now();
    }
    public Long getId() { return id; }
    public String getPaymentReference() { return paymentReference; }
    public Long getOrderId() { return orderId; }
    public Long getUserId() { return userId; }
    public BigDecimal getAmount() { return amount; }
    public PaymentMethod getPaymentMethod() { return paymentMethod; }
    public PaymentStatus getPaymentStatus() { return paymentStatus; }
    public String getTransactionId() { return transactionId; }
    public String getFailureReason() { return failureReason; }
    public String getRefundReference() { return refundReference; }
    public Instant getRefundedAt() { return refundedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}

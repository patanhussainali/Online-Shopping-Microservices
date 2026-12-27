package com.ecommerce.paymentservice.dto;

import com.ecommerce.paymentservice.entity.*;
import java.math.BigDecimal;
import java.time.Instant;

public record PaymentResponse(Long id, String paymentReference, Long orderId, Long userId,
                              BigDecimal amount, PaymentMethod paymentMethod, PaymentStatus paymentStatus,
                              String transactionId, String failureReason, String refundReference,
                              Instant refundedAt, Instant createdAt, Instant updatedAt) {
    public static PaymentResponse from(Payment p) {
        return new PaymentResponse(p.getId(), p.getPaymentReference(), p.getOrderId(), p.getUserId(),
            p.getAmount(), p.getPaymentMethod(), p.getPaymentStatus(), p.getTransactionId(),
            p.getFailureReason(), p.getRefundReference(), p.getRefundedAt(), p.getCreatedAt(), p.getUpdatedAt());
    }
    public record Status(Long id, Long orderId, PaymentStatus paymentStatus) {}
}

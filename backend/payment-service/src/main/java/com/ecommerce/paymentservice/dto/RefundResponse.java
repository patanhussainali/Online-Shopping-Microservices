package com.ecommerce.paymentservice.dto;

import com.ecommerce.paymentservice.entity.PaymentStatus;
import java.time.Instant;

public record RefundResponse(Long paymentId, String refundReference, PaymentStatus paymentStatus, Instant refundedAt) {}

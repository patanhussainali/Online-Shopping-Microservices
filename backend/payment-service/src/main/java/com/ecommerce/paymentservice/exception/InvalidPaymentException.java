package com.ecommerce.paymentservice.exception;

import org.springframework.http.HttpStatus;

public class InvalidPaymentException extends RuntimeException {
    private final HttpStatus status;
    public InvalidPaymentException(HttpStatus status, String message) { super(message); this.status = status; }
    public HttpStatus status() { return status; }
}

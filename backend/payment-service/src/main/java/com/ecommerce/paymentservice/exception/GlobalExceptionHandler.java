package com.ecommerce.paymentservice.exception;

import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.dao.DataIntegrityViolationException;
import java.time.Instant;
import java.util.*;

@RestControllerAdvice
public class GlobalExceptionHandler {
    public record ErrorBody(Instant timestamp, int status, String message, Map<String, String> errors) {}
    private ResponseEntity<ErrorBody> reply(HttpStatus status, String message, Map<String, String> errors) {
        return ResponseEntity.status(status).body(new ErrorBody(Instant.now(), status.value(), message, errors));
    }
    @ExceptionHandler(PaymentNotFoundException.class)
    ResponseEntity<ErrorBody> missing(PaymentNotFoundException e) { return reply(HttpStatus.NOT_FOUND, e.getMessage(), Map.of()); }
    @ExceptionHandler(InvalidPaymentException.class)
    ResponseEntity<ErrorBody> invalid(InvalidPaymentException e) { return reply(e.status(), e.getMessage(), Map.of()); }
    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ErrorBody> duplicate(DataIntegrityViolationException e) {
        return reply(HttpStatus.CONFLICT, "Payment already exists or conflicts with a stored payment", Map.of());
    }
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ErrorBody> validation(MethodArgumentNotValidException e) {
        Map<String, String> errors = new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors().forEach(f -> errors.putIfAbsent(f.getField(), f.getDefaultMessage()));
        return reply(HttpStatus.BAD_REQUEST, "Validation failed", errors);
    }
    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ErrorBody> malformed(HttpMessageNotReadableException e) {
        return reply(HttpStatus.BAD_REQUEST, "Invalid JSON, payment method or simulation outcome", Map.of());
    }
}

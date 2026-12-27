package com.ecommerce.orderservice.exception;

import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import java.time.Instant;
import java.util.Map;
import java.util.LinkedHashMap;

@RestControllerAdvice
public class GlobalExceptionHandler {
    public record ErrorBody(Instant timestamp, int status, String message, Map<String, String> errors) {}
    private ResponseEntity<ErrorBody> reply(HttpStatus status, String message, Map<String, String> errors) {
        return ResponseEntity.status(status).body(new ErrorBody(Instant.now(), status.value(), message, errors));
    }
    @ExceptionHandler(OrderNotFoundException.class)
    ResponseEntity<ErrorBody> missing(OrderNotFoundException e) { return reply(HttpStatus.NOT_FOUND, e.getMessage(), Map.of()); }
    @ExceptionHandler(InsufficientStockException.class)
    ResponseEntity<ErrorBody> stock(InsufficientStockException e) { return reply(HttpStatus.CONFLICT, e.getMessage(), Map.of()); }
    @ExceptionHandler(OrderApiException.class)
    ResponseEntity<ErrorBody> api(OrderApiException e) { return reply(e.status(), e.getMessage(), Map.of()); }
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ErrorBody> validation(MethodArgumentNotValidException e) {
        Map<String, String> errors = new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors().forEach(f -> errors.putIfAbsent(f.getField(), f.getDefaultMessage()));
        return reply(HttpStatus.BAD_REQUEST, "Validation failed", errors);
    }
    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ErrorBody> malformed(HttpMessageNotReadableException e) {
        return reply(HttpStatus.BAD_REQUEST, "Invalid JSON or order status", Map.of());
    }
}

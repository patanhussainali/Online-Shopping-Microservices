package com.ecommerce.userservice.exception;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    public record ErrorBody(Instant timestamp, int status, String message, Map<String, String> errors) {}

    @ExceptionHandler(UserNotFoundException.class)
    ResponseEntity<ErrorBody> handleUserNotFound(UserNotFoundException exception) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(new ErrorBody(Instant.now(), HttpStatus.NOT_FOUND.value(), exception.getMessage(), Map.of()));
    }

    @ExceptionHandler(DuplicateEmailException.class)
    ResponseEntity<ErrorBody> handleDuplicateEmail(DuplicateEmailException exception) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
            .body(new ErrorBody(Instant.now(), HttpStatus.CONFLICT.value(), exception.getMessage(), Map.of()));
    }

    @ExceptionHandler(InvalidCredentialsException.class)
    ResponseEntity<ErrorBody> handleInvalidCredentials(InvalidCredentialsException exception) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
            .body(new ErrorBody(Instant.now(), HttpStatus.UNAUTHORIZED.value(), exception.getMessage(), Map.of()));
    }

    @ExceptionHandler(ForbiddenException.class)
    ResponseEntity<ErrorBody> handleForbidden(ForbiddenException exception) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
            .body(new ErrorBody(Instant.now(), HttpStatus.FORBIDDEN.value(), exception.getMessage(), Map.of()));
    }

    @ExceptionHandler(BadRequestException.class)
    ResponseEntity<ErrorBody> handleBadRequest(BadRequestException exception) {
        return ResponseEntity.badRequest()
            .body(new ErrorBody(Instant.now(), HttpStatus.BAD_REQUEST.value(), exception.getMessage(), Map.of()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ErrorBody> handleValidation(MethodArgumentNotValidException exception) {
        Map<String, String> errors = new LinkedHashMap<>();
        exception.getBindingResult().getFieldErrors().forEach(error ->
            errors.putIfAbsent(error.getField(), error.getDefaultMessage()));
        return ResponseEntity.badRequest()
            .body(new ErrorBody(Instant.now(), HttpStatus.BAD_REQUEST.value(), "Validation failed", errors));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ErrorBody> handleUnreadable(HttpMessageNotReadableException exception) {
        return ResponseEntity.badRequest()
            .body(new ErrorBody(Instant.now(), HttpStatus.BAD_REQUEST.value(), "Invalid request body", Map.of()));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ErrorBody> handleDataIntegrity(DataIntegrityViolationException exception) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
            .body(new ErrorBody(Instant.now(), HttpStatus.CONFLICT.value(), "Email is already registered", Map.of()));
    }
}

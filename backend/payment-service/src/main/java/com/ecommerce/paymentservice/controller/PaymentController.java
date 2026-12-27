package com.ecommerce.paymentservice.controller;

import com.ecommerce.paymentservice.dto.*;
import com.ecommerce.paymentservice.exception.InvalidPaymentException;
import com.ecommerce.paymentservice.security.PaymentAuthFilter;
import com.ecommerce.paymentservice.service.PaymentService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import java.util.List;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {
    private final PaymentService service;
    public PaymentController(PaymentService service) { this.service = service; }

    @PostMapping
    public ResponseEntity<PaymentResponse> process(@Valid @RequestBody PaymentRequest request, HttpServletRequest http) {
        Long authUserId = requireUserId(http);
        var payment = service.process(request, authUserId, isAdmin(http));
        var location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(payment.id()).toUri();
        return ResponseEntity.created(location).body(payment);
    }

    @GetMapping
    public List<PaymentResponse> all(HttpServletRequest http) {
        requireAdmin(http);
        return service.all();
    }

    @GetMapping("/my")
    public List<PaymentResponse> mine(HttpServletRequest http) {
        return service.byUser(requireUserId(http));
    }

    @GetMapping("/user/{userId}")
    public List<PaymentResponse> byUser(@PathVariable Long userId, HttpServletRequest http) {
        requireOwnerOrAdmin(http, userId);
        return service.byUser(userId);
    }

    @GetMapping("/{id}")
    public PaymentResponse one(@PathVariable Long id, HttpServletRequest http) {
        PaymentResponse payment = service.one(id);
        requireOwnerOrAdmin(http, payment.userId());
        return payment;
    }

    @GetMapping("/order/{orderId}")
    public List<PaymentResponse> byOrder(@PathVariable Long orderId, HttpServletRequest http) {
        List<PaymentResponse> list = service.byOrder(orderId);
        Long authUserId = requireUserId(http);
        if (!isAdmin(http)) {
            boolean anyForeign = list.stream().anyMatch(p -> !authUserId.equals(p.userId()));
            if (anyForeign) {
                throw new InvalidPaymentException(HttpStatus.FORBIDDEN, "You do not have permission to view these payments");
            }
        }
        return list;
    }

    @GetMapping("/{id}/status")
    public PaymentResponse.Status status(@PathVariable Long id, HttpServletRequest http) {
        PaymentResponse payment = service.one(id);
        requireOwnerOrAdmin(http, payment.userId());
        return service.status(id);
    }

    @PostMapping("/{id}/refund")
    public RefundResponse refund(@PathVariable Long id, HttpServletRequest http) {
        requireAdmin(http);
        return service.refund(id);
    }

    private Long requireUserId(HttpServletRequest http) {
        Long id = (Long) http.getAttribute(PaymentAuthFilter.ATTR_USER_ID);
        if (id == null) throw new InvalidPaymentException(HttpStatus.UNAUTHORIZED, "Authentication required");
        return id;
    }

    private boolean isAdmin(HttpServletRequest http) {
        return "ADMIN".equalsIgnoreCase((String) http.getAttribute(PaymentAuthFilter.ATTR_USER_ROLE));
    }

    private void requireAdmin(HttpServletRequest http) {
        if (!isAdmin(http)) {
            throw new InvalidPaymentException(HttpStatus.FORBIDDEN, "Administrator access required");
        }
    }

    private void requireOwnerOrAdmin(HttpServletRequest http, Long ownerId) {
        Long authUserId = requireUserId(http);
        if (!isAdmin(http) && !authUserId.equals(ownerId)) {
            throw new InvalidPaymentException(HttpStatus.FORBIDDEN, "You do not have permission to access this payment");
        }
    }
}

package com.ecommerce.paymentservice.controller;

import com.ecommerce.paymentservice.dto.*;
import com.ecommerce.paymentservice.service.PaymentService;
import jakarta.validation.Valid;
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
    public ResponseEntity<PaymentResponse> process(@Valid @RequestBody PaymentRequest request) {
        var payment = service.process(request);
        var location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(payment.id()).toUri();
        return ResponseEntity.created(location).body(payment);
    }
    @GetMapping
    public List<PaymentResponse> all() { return service.all(); }
    @GetMapping("/{id}")
    public PaymentResponse one(@PathVariable Long id) { return service.one(id); }
    @GetMapping("/order/{orderId}")
    public List<PaymentResponse> byOrder(@PathVariable Long orderId) { return service.byOrder(orderId); }
    @GetMapping("/{id}/status")
    public PaymentResponse.Status status(@PathVariable Long id) { return service.status(id); }
    @PostMapping("/{id}/refund")
    public RefundResponse refund(@PathVariable Long id) { return service.refund(id); }
}

package com.ecommerce.orderservice.controller;

import com.ecommerce.orderservice.dto.*;
import com.ecommerce.orderservice.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import java.util.List;

@RestController
@RequestMapping("/api/orders")
public class OrderController {
    private final OrderService service;
    public OrderController(OrderService service) { this.service = service; }

    @PostMapping
    public ResponseEntity<OrderResponse> place(@Valid @RequestBody OrderRequest request) {
        var order = service.place(request);
        var location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}")
            .buildAndExpand(order.id()).toUri();
        return ResponseEntity.created(location).body(order);
    }
    @GetMapping
    public List<OrderResponse> all() { return service.findAll(); }
    @GetMapping("/{id}")
    public OrderResponse one(@PathVariable Long id) { return service.findById(id); }
    @GetMapping("/user/{userId}")
    public List<OrderResponse> byUser(@PathVariable Long userId) { return service.byUser(userId); }
    @PutMapping("/{id}")
    public OrderResponse update(@PathVariable Long id, @Valid @RequestBody OrderUpdateRequest request) {
        return service.update(id, request);
    }
    @PatchMapping("/{id}/status")
    public OrderResponse status(@PathVariable Long id, @Valid @RequestBody OrderStatusRequest request) {
        return service.status(id, request.status());
    }
    @DeleteMapping("/{id}")
    public OrderResponse cancel(@PathVariable Long id) { return service.cancel(id); }
}

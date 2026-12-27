package com.ecommerce.orderservice.controller;

import com.ecommerce.orderservice.dto.*;
import com.ecommerce.orderservice.exception.OrderApiException;
import com.ecommerce.orderservice.security.OrderAuthFilter;
import com.ecommerce.orderservice.service.OrderService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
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
    public ResponseEntity<OrderResponse> place(@Valid @RequestBody OrderRequest request, HttpServletRequest http) {
        Long authUserId = requireUserId(http);
        if (!isAdmin(http) && !authUserId.equals(request.userId())) {
            throw new OrderApiException(HttpStatus.FORBIDDEN, "Cannot place an order for another user");
        }
        var order = service.place(request);
        var location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}")
            .buildAndExpand(order.id()).toUri();
        return ResponseEntity.created(location).body(order);
    }

    @GetMapping
    public List<OrderResponse> all(HttpServletRequest http) {
        requireAdmin(http);
        return service.findAll();
    }

    @GetMapping("/{id}")
    public OrderResponse one(@PathVariable Long id, HttpServletRequest http) {
        OrderResponse order = service.findById(id);
        if (!Boolean.TRUE.equals(http.getAttribute(OrderAuthFilter.ATTR_INTERNAL))) {
            requireOwnerOrAdmin(http, order.userId());
        }
        return order;
    }

    @GetMapping("/user/{userId}")
    public List<OrderResponse> byUser(@PathVariable Long userId, HttpServletRequest http) {
        requireOwnerOrAdmin(http, userId);
        return service.byUser(userId);
    }

    @PutMapping("/{id}")
    public OrderResponse update(@PathVariable Long id, @Valid @RequestBody OrderUpdateRequest request, HttpServletRequest http) {
        OrderResponse existing = service.findById(id);
        requireOwnerOrAdmin(http, existing.userId());
        return service.update(id, request);
    }

    @PatchMapping("/{id}/status")
    public OrderResponse status(@PathVariable Long id, @Valid @RequestBody OrderStatusRequest request, HttpServletRequest http) {
        requireAdmin(http);
        return service.status(id, request.status());
    }

    @DeleteMapping("/{id}")
    public OrderResponse cancel(@PathVariable Long id, HttpServletRequest http) {
        OrderResponse existing = service.findById(id);
        requireOwnerOrAdmin(http, existing.userId());
        return service.cancel(id);
    }

    private Long requireUserId(HttpServletRequest http) {
        Long id = (Long) http.getAttribute(OrderAuthFilter.ATTR_USER_ID);
        if (id == null) throw new OrderApiException(HttpStatus.UNAUTHORIZED, "Authentication required");
        return id;
    }

    private boolean isAdmin(HttpServletRequest http) {
        return "ADMIN".equalsIgnoreCase((String) http.getAttribute(OrderAuthFilter.ATTR_USER_ROLE));
    }

    private void requireAdmin(HttpServletRequest http) {
        if (!isAdmin(http)) {
            throw new OrderApiException(HttpStatus.FORBIDDEN, "Administrator access required");
        }
    }

    private void requireOwnerOrAdmin(HttpServletRequest http, Long ownerId) {
        Long authUserId = requireUserId(http);
        if (!isAdmin(http) && !authUserId.equals(ownerId)) {
            throw new OrderApiException(HttpStatus.FORBIDDEN, "You do not have permission to access this order");
        }
    }
}

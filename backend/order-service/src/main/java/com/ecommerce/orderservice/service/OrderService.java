package com.ecommerce.orderservice.service;

import com.ecommerce.orderservice.client.*;
import com.ecommerce.orderservice.dto.*;
import com.ecommerce.orderservice.entity.*;
import com.ecommerce.orderservice.exception.*;
import com.ecommerce.orderservice.repository.OrderRepository;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.util.*;

@Service
@Transactional
public class OrderService {
    private final OrderRepository repository;
    private final ProductClient products;
    private final UserClient users;

    public OrderService(OrderRepository repository, ProductClient products, UserClient users) {
        this.repository = repository;
        this.products = products;
        this.users = users;
    }

    public OrderResponse place(OrderRequest request) {
        users.get(request.userId());
        var lines = prepareItems(request.items());
        var order = new Order(request.userId());
        applyItems(order, lines);
        return OrderResponse.from(repository.saveAndFlush(order));
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> findAll() {
        return repository.findAll(Sort.by(Sort.Direction.DESC, "id")).stream()
            .map(OrderResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse findById(Long id) {
        return OrderResponse.from(repository.findById(id).orElseThrow(() -> new OrderNotFoundException(id)));
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> byUser(Long userId) {
        return repository.findByUserIdOrderByIdDesc(userId).stream().map(OrderResponse::from).toList();
    }

    public OrderResponse update(Long id, OrderUpdateRequest request) {
        Order order = locked(id);
        if (order.getOrderStatus() != OrderStatus.PLACED)
            throw new OrderApiException(HttpStatus.CONFLICT, "Only placed orders can be edited");
        var lines = prepareItems(request.items());
        applyItems(order, lines);
        repository.flush();
        return OrderResponse.from(order);
    }

    public OrderResponse status(Long id, OrderStatus target) {
        Order order = locked(id);
        OrderStatus current = order.getOrderStatus();
        if (current == target) return OrderResponse.from(order);
        boolean allowed = switch (current) {
            case PLACED -> target == OrderStatus.CONFIRMED || target == OrderStatus.CANCELLED;
            case CONFIRMED -> target == OrderStatus.PROCESSING || target == OrderStatus.CANCELLED;
            case PROCESSING -> target == OrderStatus.SHIPPED || target == OrderStatus.CANCELLED;
            case SHIPPED -> target == OrderStatus.DELIVERED;
            case DELIVERED, CANCELLED -> false;
        };
        if (!allowed) throw new OrderApiException(HttpStatus.CONFLICT, "Cannot change " + current + " to " + target);
        order.changeStatus(target);
        repository.flush();
        return OrderResponse.from(order);
    }

    public OrderResponse cancel(Long id) { return status(id, OrderStatus.CANCELLED); }

    private Order locked(Long id) {
        return repository.findForUpdate(id).orElseThrow(() -> new OrderNotFoundException(id));
    }

    private List<OrderItem> prepareItems(List<OrderItemRequest> requests) {
        Set<Long> seen = new HashSet<>();
        for (var request : requests) {
            if (!seen.add(request.productId()))
                throw new OrderApiException(HttpStatus.BAD_REQUEST, "Duplicate product ID: " + request.productId());
        }
        List<OrderItem> lines = new ArrayList<>();
        for (var request : requests) {
            var product = products.get(request.productId());
            if (product.quantity() < request.quantity()) throw new InsufficientStockException(product.id());
            lines.add(new OrderItem(product.id(), product.name(), request.quantity(), product.price()));
        }
        return lines;
    }

    private void applyItems(Order order, List<OrderItem> lines) {
        BigDecimal total = lines.stream().map(OrderItem::getSubtotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        order.replaceItems(lines, total);
    }
}

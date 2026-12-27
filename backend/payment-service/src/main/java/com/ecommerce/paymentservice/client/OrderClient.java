package com.ecommerce.paymentservice.client;

import com.ecommerce.paymentservice.exception.InvalidPaymentException;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.codec.CodecException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.*;
import reactor.core.publisher.Mono;
import java.math.BigDecimal;
import java.time.Duration;

@Component
public class OrderClient {
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record OrderView(Long id, Long userId, BigDecimal totalAmount, String orderStatus) {}
    private static final String INTERNAL_KEY_HEADER = "X-Internal-Service-Key";
    private final WebClient client;
    private final Duration timeout;
    private final String internalServiceKey;
    public OrderClient(WebClient.Builder builder, @Value("${clients.order-url}") String url,
                       @Value("${clients.timeout-ms:3000}") int timeoutMs,
                       @Value("${internal.service-key:}") String internalServiceKey) {
        client = builder.clone().baseUrl(url).build();
        timeout = Duration.ofMillis(timeoutMs * 2L);
        this.internalServiceKey = internalServiceKey == null ? "" : internalServiceKey.trim();
    }
    public OrderView get(Long id) {
        try {
            var request = client.get().uri("/api/orders/{id}", id);
            if (!internalServiceKey.isEmpty()) {
                request = request.header(INTERNAL_KEY_HEADER, internalServiceKey);
            }
            var order = request.retrieve()
                .onStatus(s -> s.value() == 404, r -> Mono.error(
                    new InvalidPaymentException(HttpStatus.NOT_FOUND, "Order not found: " + id)))
                .onStatus(s -> s.isError(), r -> Mono.error(
                    new InvalidPaymentException(HttpStatus.SERVICE_UNAVAILABLE, "Order Service unavailable")))
                .bodyToMono(OrderView.class).block(timeout);
            if (order == null || !id.equals(order.id()) || order.userId() == null ||
                order.totalAmount() == null || order.totalAmount().signum() <= 0 || order.orderStatus() == null)
                throw new InvalidPaymentException(HttpStatus.BAD_GATEWAY, "Invalid order response");
            return order;
        } catch (WebClientException | CodecException | IllegalStateException e) {
            throw new InvalidPaymentException(HttpStatus.SERVICE_UNAVAILABLE, "Order Service unavailable");
        }
    }
}

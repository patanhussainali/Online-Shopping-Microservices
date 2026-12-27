package com.ecommerce.orderservice.client;

import com.ecommerce.orderservice.exception.OrderApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.*;
import org.springframework.core.codec.CodecException;
import reactor.core.publisher.Mono;
import java.math.BigDecimal;
import java.time.Duration;

@Component
public class ProductClient {
    public record Product(Long id, String name, BigDecimal price, int quantity) {}
    private final WebClient client;
    private final Duration timeout;
    public ProductClient(WebClient.Builder builder, @Value("${clients.product-url}") String url,
                         @Value("${clients.timeout-ms:3000}") int timeoutMs) {
        client = builder.clone().baseUrl(url).build();
        timeout = Duration.ofMillis(timeoutMs * 2L);
    }
    public Product get(Long id) {
        try {
            Product product = client.get().uri("/api/products/{id}", id).retrieve()
                .onStatus(s -> s.value() == 404, r -> Mono.error(
                    new OrderApiException(HttpStatus.NOT_FOUND, "Product not found: " + id)))
                .onStatus(s -> s.isError(), r -> Mono.error(
                    new OrderApiException(HttpStatus.SERVICE_UNAVAILABLE, "Product Service unavailable")))
                .bodyToMono(Product.class).block(timeout);
            if (product == null || !id.equals(product.id()) || product.name() == null ||
                product.price() == null || product.price().signum() <= 0 || product.quantity() < 0)
                throw new OrderApiException(HttpStatus.BAD_GATEWAY, "Invalid product response");
            return product;
        } catch (WebClientException | CodecException | IllegalStateException e) {
            throw new OrderApiException(HttpStatus.SERVICE_UNAVAILABLE, "Product Service unavailable");
        }
    }
}

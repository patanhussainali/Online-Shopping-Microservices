package com.ecommerce.orderservice.client;

import com.ecommerce.orderservice.exception.OrderApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.*;
import org.springframework.core.codec.CodecException;
import reactor.core.publisher.Mono;
import java.time.Duration;

@Component
public class UserClient {
    public record User(Long id, String fullName, String email) {}
    private final WebClient client;
    private final Duration timeout;
    public UserClient(WebClient.Builder builder, @Value("${clients.user-url}") String url,
                      @Value("${clients.timeout-ms:3000}") int timeoutMs) {
        client = builder.clone().baseUrl(url).build();
        timeout = Duration.ofMillis(timeoutMs * 2L);
    }
    public User get(Long id) {
        try {
            User user = client.get().uri("/api/users/{id}", id).retrieve()
                .onStatus(s -> s.value() == 404, r -> Mono.error(
                    new OrderApiException(HttpStatus.NOT_FOUND, "User not found: " + id)))
                .onStatus(s -> s.isError(), r -> Mono.error(
                    new OrderApiException(HttpStatus.SERVICE_UNAVAILABLE, "User Service unavailable")))
                .bodyToMono(User.class).block(timeout);
            if (user == null || !id.equals(user.id()))
                throw new OrderApiException(HttpStatus.BAD_GATEWAY, "Invalid user response");
            return user;
        } catch (WebClientException | CodecException | IllegalStateException e) {
            throw new OrderApiException(HttpStatus.SERVICE_UNAVAILABLE, "User Service unavailable");
        }
    }
}

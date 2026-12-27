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
    private static final String INTERNAL_KEY_HEADER = "X-Internal-Service-Key";
    private final WebClient client;
    private final Duration timeout;
    private final String internalServiceKey;
    public UserClient(WebClient.Builder builder, @Value("${clients.user-url}") String url,
                      @Value("${clients.timeout-ms:3000}") int timeoutMs,
                      @Value("${internal.service-key:}") String internalServiceKey) {
        client = builder.clone().baseUrl(url).build();
        timeout = Duration.ofMillis(timeoutMs * 2L);
        this.internalServiceKey = internalServiceKey == null ? "" : internalServiceKey.trim();
    }
    public User get(Long id) {
        try {
            var request = client.get().uri("/api/users/{id}", id);
            if (!internalServiceKey.isEmpty()) {
                request = request.header(INTERNAL_KEY_HEADER, internalServiceKey);
            }
            User user = request.retrieve()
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

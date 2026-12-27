package com.ecommerce.apigateway;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.reactive.AutoConfigureWebTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.reactive.server.WebTestClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false",
        "jwt.secret=dGVzdC1qd3Qtc2VjcmV0LWZvci11bml0LXRlc3RzLW9ubHktMzItYnl0ZXMtbG9uZw==",
        "internal.service-key=test-gateway-secret"
    })
@AutoConfigureWebTestClient
class GatewayTest {
    @Autowired WebTestClient client;

    @Test
    void healthAndMissingRoute() {
        client.get().uri("/actuator/health").exchange().expectStatus().isOk();
        client.get().uri("/unknown").exchange().expectStatus().isNotFound()
            .expectBody().jsonPath("$.message").isEqualTo("Route not found");
    }

    @Test
    void unavailableInstanceAndProtectedProductWrite() {
        client.get().uri("/api/products").exchange().expectStatus().isEqualTo(503)
            .expectBody().jsonPath("$.message").isEqualTo("Service unavailable");
        client.post().uri("/api/products")
            .contentType(MediaType.APPLICATION_JSON)
            .bodyValue("{\"name\":\"Test\",\"description\":\"d\",\"price\":10,\"quantity\":1}")
            .exchange().expectStatus().isUnauthorized();
    }
}

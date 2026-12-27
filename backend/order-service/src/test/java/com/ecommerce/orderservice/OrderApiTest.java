package com.ecommerce.orderservice;

import com.ecommerce.orderservice.client.ProductClient;
import com.ecommerce.orderservice.client.UserClient;
import com.ecommerce.orderservice.entity.OrderStatus;
import com.ecommerce.orderservice.exception.OrderApiException;
import com.ecommerce.orderservice.repository.OrderRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import java.math.BigDecimal;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"eureka.client.enabled=false", "clients.discovery-enabled=false"})
@AutoConfigureMockMvc
@TestPropertySource(properties = {
    "spring.datasource.url=jdbc:h2:mem:order-tests;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop"
})
class OrderApiTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired OrderRepository repository;
    @MockBean ProductClient products;
    @MockBean UserClient users;
    private static final String REQUEST = """
        {"userId":1,"items":[{"productId":10,"quantity":2},{"productId":11,"quantity":1}]}
        """;

    @BeforeEach
    void setup() {
        repository.deleteAll();
        when(users.get(1L)).thenReturn(new UserClient.User(1L, "Customer", "customer@example.com"));
        when(products.get(10L)).thenReturn(new ProductClient.Product(10L, "Lamp", new BigDecimal("19.99"), 5));
        when(products.get(11L)).thenReturn(new ProductClient.Product(11L, "Cable", new BigDecimal("5.50"), 3));
    }

    @Test
    void lifecycle() throws Exception {
        var result = mvc.perform(post("/api/orders").contentType(MediaType.APPLICATION_JSON).content(REQUEST))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.totalAmount").value(45.48))
            .andExpect(jsonPath("$.items.length()").value(2))
            .andExpect(jsonPath("$.orderStatus").value("PLACED")).andReturn();
        long id = mapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
        mvc.perform(get("/api/orders")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(get("/api/orders/{id}", id)).andExpect(status().isOk());
        mvc.perform(get("/api/orders/user/1")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(put("/api/orders/{id}", id).contentType(MediaType.APPLICATION_JSON)
                .content("{\"items\":[{\"productId\":10,\"quantity\":3}]}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalAmount").value(59.97));
        mvc.perform(patch("/api/orders/{id}/status", id).contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"CONFIRMED\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.orderStatus").value("CONFIRMED"));
        mvc.perform(put("/api/orders/{id}", id).contentType(MediaType.APPLICATION_JSON)
                .content("{\"items\":[{\"productId\":10,\"quantity\":1}]}"))
            .andExpect(status().isConflict());
        mvc.perform(delete("/api/orders/{id}", id)).andExpect(status().isOk())
            .andExpect(jsonPath("$.orderStatus").value("CANCELLED"));
    }

    @Test
    void rejectsInvalidAndMissingDependencies() throws Exception {
        when(users.get(99L)).thenThrow(new OrderApiException(HttpStatus.NOT_FOUND, "User not found: 99"));
        when(products.get(99L)).thenThrow(new OrderApiException(HttpStatus.NOT_FOUND, "Product not found: 99"));
        when(products.get(12L)).thenThrow(new OrderApiException(HttpStatus.SERVICE_UNAVAILABLE, "Product Service unavailable"));
        postOrder("{\"userId\":99,\"items\":[{\"productId\":10,\"quantity\":1}]}", 404);
        postOrder("{\"userId\":1,\"items\":[{\"productId\":99,\"quantity\":1}]}", 404);
        postOrder("{\"userId\":1,\"items\":[{\"productId\":12,\"quantity\":1}]}", 503);
        postOrder("{\"userId\":1,\"items\":[{\"productId\":10,\"quantity\":6}]}", 409);
        postOrder("{\"userId\":1,\"items\":[{\"productId\":10,\"quantity\":0}]}", 400);
        postOrder("{\"userId\":1,\"items\":[]}", 400);
        postOrder("{\"userId\":1,\"items\":[{\"productId\":10,\"quantity\":1},{\"productId\":10,\"quantity\":1}]}", 400);
        mvc.perform(get("/api/orders/999999")).andExpect(status().isNotFound());
        mvc.perform(patch("/api/orders/999999/status").contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"INVALID\"}")).andExpect(status().isBadRequest());
        org.junit.jupiter.api.Assertions.assertEquals(0, repository.count());
    }

    private void postOrder(String json, int expected) throws Exception {
        mvc.perform(post("/api/orders").contentType(MediaType.APPLICATION_JSON).content(json))
            .andExpect(status().is(expected));
    }
}

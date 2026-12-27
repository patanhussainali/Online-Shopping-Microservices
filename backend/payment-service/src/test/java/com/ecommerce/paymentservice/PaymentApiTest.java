package com.ecommerce.paymentservice;

import com.ecommerce.paymentservice.client.OrderClient;
import com.ecommerce.paymentservice.exception.InvalidPaymentException;
import com.ecommerce.paymentservice.repository.PaymentRepository;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import java.math.BigDecimal;
import java.util.concurrent.*;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"eureka.client.enabled=false", "clients.discovery-enabled=false"})
@AutoConfigureMockMvc
@TestPropertySource(properties = {
    "spring.datasource.url=jdbc:h2:mem:payment-tests;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "internal.service-key=test-gateway-secret"
})
class PaymentApiTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired PaymentRepository repository;
    @MockBean OrderClient orders;

    @BeforeEach
    void setup() {
        repository.deleteAll();
        for (long id = 1; id <= 5; id++) {
            when(orders.get(id)).thenReturn(new OrderClient.OrderView(id, 10L, new BigDecimal("39.98"), "PLACED"));
        }
        when(orders.get(6L)).thenReturn(new OrderClient.OrderView(6L, 10L, new BigDecimal("39.98"), "CANCELLED"));
        when(orders.get(7L)).thenThrow(new InvalidPaymentException(HttpStatus.NOT_FOUND, "Order not found"));
        when(orders.get(8L)).thenThrow(new InvalidPaymentException(HttpStatus.SERVICE_UNAVAILABLE, "Order Service unavailable"));
    }

    private MockHttpServletRequestBuilder asAdmin(MockHttpServletRequestBuilder req) {
        return req.header("X-Gateway-Secret", "test-gateway-secret")
            .header("X-Auth-User-Id", "999")
            .header("X-Auth-User-Role", "ADMIN");
    }

    private MockHttpServletRequestBuilder asCustomer(MockHttpServletRequestBuilder req, long userId) {
        return req.header("X-Gateway-Secret", "test-gateway-secret")
            .header("X-Auth-User-Id", String.valueOf(userId))
            .header("X-Auth-User-Role", "CUSTOMER");
    }

    @Test
    void lifecycleRefundAndRbac() throws Exception {
        var result = mvc.perform(asCustomer(post("/api/payments"), 10L).contentType(MediaType.APPLICATION_JSON)
                .content("{\"orderId\":1,\"paymentMethod\":\"UPI\"}"))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.paymentStatus").value("SUCCESS"))
            .andExpect(jsonPath("$.amount").value(39.98)).andExpect(jsonPath("$.transactionId").exists()).andReturn();
        long id = mapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();

        // Customer cannot list all payments, view another user's payment, or trigger refund
        mvc.perform(asCustomer(get("/api/payments"), 10L)).andExpect(status().isForbidden());
        mvc.perform(asCustomer(get("/api/payments/{id}", id), 99L)).andExpect(status().isForbidden());
        mvc.perform(asCustomer(post("/api/payments/{id}/refund", id), 10L)).andExpect(status().isForbidden());

        // Owner & Admin access
        mvc.perform(asCustomer(get("/api/payments/my"), 10L)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(asAdmin(get("/api/payments"))).andExpect(status().isOk());
        mvc.perform(asCustomer(get("/api/payments/{id}", id), 10L)).andExpect(status().isOk());
        mvc.perform(asCustomer(get("/api/payments/order/1"), 10L)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(asCustomer(get("/api/payments/{id}/status", id), 10L)).andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentStatus").value("SUCCESS"));
        pay(1, "UPI", "SUCCESS", 409);
        mvc.perform(asAdmin(post("/api/payments/{id}/refund", id))).andExpect(status().isOk())
            .andExpect(jsonPath("$.paymentStatus").value("REFUNDED")).andExpect(jsonPath("$.refundReference").exists());
        mvc.perform(asAdmin(post("/api/payments/{id}/refund", id))).andExpect(status().isConflict());
        pay(1, "UPI", "SUCCESS", 409);
    }

    @Test
    void methodsFailuresAndValidation() throws Exception {
        pay(2, "CREDIT_CARD", "SUCCESS", 201);
        pay(3, "DEBIT_CARD", "SUCCESS", 201);
        pay(4, "NET_BANKING", "SUCCESS", 201);
        pay(5, "UPI", "FAILED", 201);
        long failedId = repository.findByOrderIdOrderByIdDesc(5L).getFirst().getId();
        mvc.perform(asAdmin(post("/api/payments/{id}/refund", failedId))).andExpect(status().isConflict());
        pay(6, "UPI", "SUCCESS", 409);
        pay(7, "UPI", "SUCCESS", 404);
        pay(8, "UPI", "SUCCESS", 503);
        pay(0, "UPI", "SUCCESS", 400);
        pay(9, "UNKNOWN", "SUCCESS", 400);
        mvc.perform(asCustomer(post("/api/payments"), 10L).contentType(MediaType.APPLICATION_JSON)
            .content("{\"orderId\":1,\"paymentMethod\":\"UPI\",\"amount\":1}"))
            .andExpect(status().isBadRequest());
        mvc.perform(asAdmin(get("/api/payments/999999"))).andExpect(status().isNotFound());
        mvc.perform(asAdmin(post("/api/payments/999999/refund"))).andExpect(status().isNotFound());
    }

    @Test
    void concurrentRequestsCreateOnePayment() throws Exception {
        try (var pool = Executors.newFixedThreadPool(2)) {
            var gate = new CountDownLatch(1);
            Callable<Integer> attempt = () -> {
                gate.await();
                return mvc.perform(asCustomer(post("/api/payments"), 10L).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"orderId\":1,\"paymentMethod\":\"UPI\"}"))
                    .andReturn().getResponse().getStatus();
            };
            var a = pool.submit(attempt);
            var b = pool.submit(attempt);
            gate.countDown();
            var statuses = List.of(a.get(15, TimeUnit.SECONDS), b.get(15, TimeUnit.SECONDS));
            assertTrue(statuses.contains(201) && statuses.contains(409), statuses.toString());
            assertEquals(1, repository.count());
        }
    }

    private void pay(long orderId, String method, String outcome, int expected) throws Exception {
        mvc.perform(asCustomer(post("/api/payments"), 10L).contentType(MediaType.APPLICATION_JSON)
                .content("{\"orderId\":" + orderId + ",\"paymentMethod\":\"" + method +
                    "\",\"simulationOutcome\":\"" + outcome + "\"}"))
            .andExpect(status().is(expected));
    }
}

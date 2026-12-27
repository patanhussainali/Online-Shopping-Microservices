package com.ecommerce.product;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.http.MediaType;
import com.fasterxml.jackson.databind.ObjectMapper;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"eureka.client.enabled=false", "clients.discovery-enabled=false"})
@AutoConfigureMockMvc
@TestPropertySource(properties = {
    "spring.datasource.url=jdbc:h2:mem:products;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop"
})
class ProductApiTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    private static final String PRODUCT = """
        {"name":"Desk lamp","description":"LED lamp","price":19.99,"quantity":12}
        """;

    @Test
    void crud() throws Exception {
        var result = mvc.perform(post("/api/products").contentType(MediaType.APPLICATION_JSON)
                .content(PRODUCT)).andExpect(status().isCreated())
            .andExpect(jsonPath("$.name").value("Desk lamp"))
            .andExpect(jsonPath("$.createdDate").exists()).andReturn();
        long id = mapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
        mvc.perform(get("/api/products")).andExpect(status().isOk())
            .andExpect(jsonPath("$").isArray());
        mvc.perform(get("/api/products/{id}", id)).andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(id));
        mvc.perform(put("/api/products/{id}", id).contentType(MediaType.APPLICATION_JSON)
                .content(PRODUCT.replace("12}", "8}")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.quantity").value(8));
        mvc.perform(delete("/api/products/{id}", id)).andExpect(status().isNoContent());
        mvc.perform(get("/api/products/{id}", id)).andExpect(status().isNotFound());
        mvc.perform(delete("/api/products/{id}", id)).andExpect(status().isNotFound());
    }
    @Test
    void rejectsInvalidProduct() throws Exception {
        mvc.perform(post("/api/products").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"\",\"description\":\"lamp\",\"price\":0,\"quantity\":-1}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors.name").exists())
            .andExpect(jsonPath("$.errors.price").exists()).andExpect(jsonPath("$.errors.quantity").exists());
    }
}

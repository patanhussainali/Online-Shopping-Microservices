package com.ecommerce.userservice;

import com.ecommerce.userservice.entity.User;
import com.ecommerce.userservice.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"eureka.client.enabled=false", "clients.discovery-enabled=false"})
@AutoConfigureMockMvc
@TestPropertySource(properties = {
    "spring.datasource.url=jdbc:h2:mem:userdb;MODE=MySQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop"
})
class UserApiTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UserRepository userRepository;
    @Autowired PasswordEncoder passwordEncoder;

    private static final String ARUN_REQUEST = """
        {
          "fullName": "Arun Kumar",
          "email": "arun@gmail.com",
          "password": "Arun@123",
          "phoneNumber": "9876543210",
          "address": "Chennai, Tamil Nadu"
        }
        """;

    private static final String PRIYA_REQUEST = """
        {
          "fullName": "Priya Nair",
          "email": "priya@gmail.com",
          "password": "Priya@123",
          "phoneNumber": "9123456780",
          "address": "Coimbatore, Tamil Nadu"
        }
        """;

    @BeforeEach
    void clearUsers() {
        userRepository.deleteAll();
    }

    @Test
    void fullCrudLifecycleAndBcryptHashing() throws Exception {
        // 1. Register first user
        var registerResult = mvc.perform(post("/api/users")
                .contentType(MediaType.APPLICATION_JSON)
                .content(ARUN_REQUEST))
            .andExpect(status().isCreated())
            .andExpect(header().exists("Location"))
            .andExpect(jsonPath("$.id").exists())
            .andExpect(jsonPath("$.fullName").value("Arun Kumar"))
            .andExpect(jsonPath("$.email").value("arun@gmail.com"))
            .andExpect(jsonPath("$.phoneNumber").value("9876543210"))
            .andExpect(jsonPath("$.address").value("Chennai, Tamil Nadu"))
            .andExpect(jsonPath("$.createdAt").exists())
            .andExpect(jsonPath("$.password").doesNotExist())
            .andReturn();

        long arunId = mapper.readTree(registerResult.getResponse().getContentAsString())
            .get("id").asLong();

        // Verify password stored as BCrypt hash
        User saved = userRepository.findById(arunId).orElseThrow();
        assertThat(saved.getPassword()).isNotEqualTo("Arun@123");
        assertThat(saved.getPassword()).matches("^\\$2[aby]\\$\\d{2}\\$.{53}$");
        assertThat(passwordEncoder.matches("Arun@123", saved.getPassword())).isTrue();

        // 2. Register second user with different email
        mvc.perform(post("/api/users")
                .contentType(MediaType.APPLICATION_JSON)
                .content(PRIYA_REQUEST))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.email").value("priya@gmail.com"))
            .andExpect(jsonPath("$.password").doesNotExist());

        // 3. Get all users
        mvc.perform(get("/api/users"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[0].password").doesNotExist())
            .andExpect(jsonPath("$[1].password").doesNotExist());

        // 4. Get user by ID
        mvc.perform(get("/api/users/{id}", arunId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(arunId))
            .andExpect(jsonPath("$.email").value("arun@gmail.com"))
            .andExpect(jsonPath("$.password").doesNotExist());

        // 5. Update user details
        String updateBody = """
            {
              "fullName": "Arun K.",
              "email": "arun@gmail.com",
              "password": "NewPassword@456",
              "phoneNumber": "9998887776",
              "address": "Madurai, Tamil Nadu"
            }
            """;
        mvc.perform(put("/api/users/{id}", arunId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(updateBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.fullName").value("Arun K."))
            .andExpect(jsonPath("$.phoneNumber").value("9998887776"))
            .andExpect(jsonPath("$.address").value("Madurai, Tamil Nadu"))
            .andExpect(jsonPath("$.password").doesNotExist());

        User updated = userRepository.findById(arunId).orElseThrow();
        assertThat(passwordEncoder.matches("NewPassword@456", updated.getPassword())).isTrue();

        // 6. Delete user and verify subsequent 404
        mvc.perform(delete("/api/users/{id}", arunId))
            .andExpect(status().isNoContent());
        mvc.perform(get("/api/users/{id}", arunId))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.status").value(404));
        mvc.perform(delete("/api/users/{id}", arunId))
            .andExpect(status().isNotFound());
    }

    @Test
    void rejectsDuplicateEmailOnRegisterAndUpdate() throws Exception {
        mvc.perform(post("/api/users")
                .contentType(MediaType.APPLICATION_JSON)
                .content(ARUN_REQUEST))
            .andExpect(status().isCreated());

        // Duplicate email (case-insensitive)
        mvc.perform(post("/api/users")
                .contentType(MediaType.APPLICATION_JSON)
                .content(ARUN_REQUEST.replace("arun@gmail.com", "ARUN@gmail.com")))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.status").value(409));

        var priyaResult = mvc.perform(post("/api/users")
                .contentType(MediaType.APPLICATION_JSON)
                .content(PRIYA_REQUEST))
            .andExpect(status().isCreated())
            .andReturn();
        long priyaId = mapper.readTree(priyaResult.getResponse().getContentAsString())
            .get("id").asLong();

        // Updating Priya to Arun's email must return 409 Conflict
        mvc.perform(put("/api/users/{id}", priyaId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(PRIYA_REQUEST.replace("priya@gmail.com", "arun@gmail.com")))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.status").value(409));
    }

    @Test
    void rejectsInvalidEmailAndMissingRequiredFields() throws Exception {
        mvc.perform(post("/api/users")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "Arun Kumar",
                      "email": "not-an-email",
                      "password": "Arun@123",
                      "phoneNumber": "9876543210",
                      "address": "Chennai, Tamil Nadu"
                    }
                    """))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.errors.email").exists());

        mvc.perform(post("/api/users")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "",
                      "email": "",
                      "password": "",
                      "phoneNumber": "",
                      "address": ""
                    }
                    """))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.errors.fullName").exists())
            .andExpect(jsonPath("$.errors.email").exists())
            .andExpect(jsonPath("$.errors.password").exists())
            .andExpect(jsonPath("$.errors.phoneNumber").exists())
            .andExpect(jsonPath("$.errors.address").exists());
    }
}

package com.ecommerce.userservice;

import com.ecommerce.userservice.entity.User;
import com.ecommerce.userservice.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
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

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
    "eureka.client.enabled=false",
    "spring.datasource.url=jdbc:h2:mem:userdb;MODE=MySQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "jwt.secret=dGVzdC1qd3Qtc2VjcmV0LWZvci11bml0LXRlc3RzLW9ubHktMzItYnl0ZXMtbG9uZw==",
    "internal.service-key=test-internal-service-key-value"
})
class UserApiTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UserRepository userRepository;
    @Autowired PasswordEncoder passwordEncoder;

    private static final String ARUN_REGISTER = """
        {
          "fullName": "Arun Kumar",
          "email": "arun@gmail.com",
          "password": "Arun@123",
          "confirmPassword": "Arun@123",
          "phoneNumber": "9876543210",
          "address": "Chennai, Tamil Nadu"
        }
        """;

    private static final String PRIYA_REGISTER = """
        {
          "fullName": "Priya Nair",
          "email": "priya@gmail.com",
          "password": "Priya@123",
          "confirmPassword": "Priya@123",
          "phoneNumber": "9123456780",
          "address": "Coimbatore, Tamil Nadu"
        }
        """;

    @BeforeEach
    void clearUsers() {
        userRepository.deleteAll();
    }

    @Test
    void completeAuthProfilePasswordAndLogoutLifecycle() throws Exception {
        // 1. Register user
        var regResult = mvc.perform(post("/api/users/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(ARUN_REGISTER))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.id").exists())
            .andExpect(jsonPath("$.email").value("arun@gmail.com"))
            .andExpect(jsonPath("$.role").value("CUSTOMER"))
            .andExpect(jsonPath("$.active").value(true))
            .andExpect(jsonPath("$.password").doesNotExist())
            .andReturn();
        long arunId = mapper.readTree(regResult.getResponse().getContentAsString()).get("id").asLong();

        // Verify BCrypt hash stored
        User saved = userRepository.findById(arunId).orElseThrow();
        assertThat(saved.getPassword()).isNotEqualTo("Arun@123");
        assertThat(saved.getPassword()).matches("^\\$2[aby]\\$\\d{2}\\$.{53}$");
        assertThat(passwordEncoder.matches("Arun@123", saved.getPassword())).isTrue();

        // 2. Unauthenticated access blocked
        mvc.perform(get("/api/users/auth/me")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/users/{id}", arunId)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/users")).andExpect(status().isUnauthorized());

        // 3. Invalid login rejected
        mvc.perform(post("/api/users/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"arun@gmail.com\",\"password\":\"Wrong@999\",\"rememberMe\":false}"))
            .andExpect(status().isUnauthorized());

        mvc.perform(post("/api/users/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"nobody@gmail.com\",\"password\":\"Arun@123\",\"rememberMe\":false}"))
            .andExpect(status().isUnauthorized());

        // 4. Valid login returns HttpOnly cookie and no raw token in body
        var loginRes = mvc.perform(post("/api/users/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"arun@gmail.com\",\"password\":\"Arun@123\",\"rememberMe\":false}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.authenticated").value(true))
            .andExpect(jsonPath("$.user.email").value("arun@gmail.com"))
            .andExpect(jsonPath("$.token").doesNotExist())
            .andExpect(jsonPath("$.user.password").doesNotExist())
            .andExpect(cookie().httpOnly("KINGMIX_AUTH", true))
            .andReturn();
        Cookie authCookie = loginRes.getResponse().getCookie("KINGMIX_AUTH");
        assertThat(authCookie).isNotNull();

        // 5. Get own profile & update profile without password
        mvc.perform(get("/api/users/auth/me").cookie(authCookie))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.fullName").value("Arun Kumar"))
            .andExpect(jsonPath("$.password").doesNotExist());

        mvc.perform(put("/api/users/me").cookie(authCookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "Arun K.",
                      "email": "arun@gmail.com",
                      "phoneNumber": "9998887776",
                      "address": "Madurai, Tamil Nadu"
                    }
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.fullName").value("Arun K."))
            .andExpect(jsonPath("$.address").value("Madurai, Tamil Nadu"));

        // 6. Ownership check: Arun cannot view Priya or list all users
        var priyaRes = mvc.perform(post("/api/users/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(PRIYA_REGISTER))
            .andExpect(status().isCreated())
            .andReturn();
        long priyaId = mapper.readTree(priyaRes.getResponse().getContentAsString()).get("id").asLong();

        mvc.perform(get("/api/users/{id}", priyaId).cookie(authCookie)).andExpect(status().isForbidden());
        mvc.perform(get("/api/users").cookie(authCookie)).andExpect(status().isForbidden());

        // 7. Internal service key allows Order Service customer verification on GET /api/users/{id}
        mvc.perform(get("/api/users/{id}", priyaId)
                .header("X-Internal-Service-Key", "test-internal-service-key-value"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(priyaId));

        // 8. Change password invalidates old JWT & old password
        var pwRes = mvc.perform(patch("/api/users/me/password").cookie(authCookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "currentPassword": "Arun@123",
                      "newPassword": "NewPassword@456",
                      "confirmPassword": "NewPassword@456"
                    }
                    """))
            .andExpect(status().isOk())
            .andExpect(cookie().httpOnly("KINGMIX_AUTH", true))
            .andReturn();
        Cookie newCookie = pwRes.getResponse().getCookie("KINGMIX_AUTH");
        assertThat(newCookie).isNotNull();

        // Old cookie is now invalidated because tokenVersion changed
        mvc.perform(get("/api/users/auth/me").cookie(authCookie)).andExpect(status().isUnauthorized());

        // Old password rejected, new password works
        mvc.perform(post("/api/users/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"arun@gmail.com\",\"password\":\"Arun@123\",\"rememberMe\":false}"))
            .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/users/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"arun@gmail.com\",\"password\":\"NewPassword@456\",\"rememberMe\":false}"))
            .andExpect(status().isOk());

        // 9. Logout invalidates token on server
        mvc.perform(post("/api/users/auth/logout").cookie(newCookie))
            .andExpect(status().isOk());
        mvc.perform(get("/api/users/auth/me").cookie(newCookie))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsDuplicateEmailWeakPasswordAndMismatchedConfirmation() throws Exception {
        mvc.perform(post("/api/users/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(ARUN_REGISTER))
            .andExpect(status().isCreated());

        // Duplicate email (case-insensitive)
        mvc.perform(post("/api/users/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(ARUN_REGISTER.replace("arun@gmail.com", "ARUN@gmail.com")))
            .andExpect(status().isConflict());

        // Mismatched confirm password
        mvc.perform(post("/api/users/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(ARUN_REGISTER.replace("arun@gmail.com", "x@gmail.com").replace("\"confirmPassword\": \"Arun@123\"", "\"confirmPassword\": \"Diff@123\"")))
            .andExpect(status().isBadRequest());

        // Weak password
        mvc.perform(post("/api/users/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "Weak Pw",
                      "email": "weak@gmail.com",
                      "password": "simple",
                      "confirmPassword": "simple",
                      "phoneNumber": "9876543210",
                      "address": "Chennai"
                    }
                    """))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.errors.password").exists());
    }

    @Test
    void rejectsDisabledAccountLogin() throws Exception {
        mvc.perform(post("/api/users/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(ARUN_REGISTER))
            .andExpect(status().isCreated());

        User user = userRepository.findByEmailIgnoreCase("arun@gmail.com").orElseThrow();
        user.setActive(false);
        userRepository.save(user);

        mvc.perform(post("/api/users/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"arun@gmail.com\",\"password\":\"Arun@123\",\"rememberMe\":false}"))
            .andExpect(status().isForbidden());
    }
}

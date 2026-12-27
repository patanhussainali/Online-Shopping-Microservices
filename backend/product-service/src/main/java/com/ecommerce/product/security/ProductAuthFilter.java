package com.ecommerce.product.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Map;

@Component
public class ProductAuthFilter extends OncePerRequestFilter {

    public static final String HEADER_ROLE = "X-Auth-User-Role";
    public static final String HEADER_GATEWAY_SECRET = "X-Gateway-Secret";

    private final String gatewaySecret;
    private final ObjectMapper mapper;

    public ProductAuthFilter(@Value("${internal.service-key:}") String gatewaySecret, ObjectMapper mapper) {
        this.gatewaySecret = gatewaySecret == null ? "" : gatewaySecret.trim();
        this.mapper = mapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
        throws ServletException, IOException {
        String method = request.getMethod();
        String path = request.getRequestURI();

        if (!path.startsWith("/api/products") || "GET".equalsIgnoreCase(method) || "OPTIONS".equalsIgnoreCase(method)) {
            chain.doFilter(request, response);
            return;
        }

        if (!hasValidGatewaySecret(request)) {
            writeError(response, HttpStatus.UNAUTHORIZED, "Authentication required");
            return;
        }

        String role = request.getHeader(HEADER_ROLE);
        if (!"ADMIN".equalsIgnoreCase(role)) {
            writeError(response, HttpStatus.FORBIDDEN, "Administrator access required");
            return;
        }

        chain.doFilter(request, response);
    }

    private boolean hasValidGatewaySecret(HttpServletRequest request) {
        if (gatewaySecret.isEmpty()) return false;
        String supplied = request.getHeader(HEADER_GATEWAY_SECRET);
        if (supplied == null || supplied.isBlank()) return false;
        return MessageDigest.isEqual(
            gatewaySecret.getBytes(StandardCharsets.UTF_8),
            supplied.trim().getBytes(StandardCharsets.UTF_8)
        );
    }

    private void writeError(HttpServletResponse response, HttpStatus status, String message) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        mapper.writeValue(response.getOutputStream(), Map.of(
            "timestamp", Instant.now().toString(),
            "status", status.value(),
            "message", message,
            "errors", Map.of()
        ));
    }
}

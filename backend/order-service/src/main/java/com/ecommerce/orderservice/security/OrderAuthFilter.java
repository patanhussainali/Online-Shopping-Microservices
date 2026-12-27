package com.ecommerce.orderservice.security;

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
import java.util.regex.Pattern;

@Component
public class OrderAuthFilter extends OncePerRequestFilter {

    public static final String ATTR_USER_ID = "authUserId";
    public static final String ATTR_USER_ROLE = "authUserRole";
    public static final String ATTR_INTERNAL = "internalServiceCall";
    public static final String HEADER_USER_ID = "X-Auth-User-Id";
    public static final String HEADER_ROLE = "X-Auth-User-Role";
    public static final String HEADER_GATEWAY_SECRET = "X-Gateway-Secret";
    public static final String HEADER_INTERNAL_KEY = "X-Internal-Service-Key";

    private static final Pattern SINGLE_ORDER = Pattern.compile("^/api/orders/\\d+$");

    private final String internalKey;
    private final ObjectMapper mapper;

    public OrderAuthFilter(@Value("${internal.service-key:}") String internalKey, ObjectMapper mapper) {
        this.internalKey = internalKey == null ? "" : internalKey.trim();
        this.mapper = mapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
        throws ServletException, IOException {
        String method = request.getMethod();
        String path = request.getRequestURI();

        if (!path.startsWith("/api/orders") || "OPTIONS".equalsIgnoreCase(method)) {
            chain.doFilter(request, response);
            return;
        }

        if ("GET".equalsIgnoreCase(method) && SINGLE_ORDER.matcher(path).matches()
            && matchesSecret(request.getHeader(HEADER_INTERNAL_KEY))) {
            request.setAttribute(ATTR_INTERNAL, Boolean.TRUE);
            chain.doFilter(request, response);
            return;
        }

        if (!matchesSecret(request.getHeader(HEADER_GATEWAY_SECRET))) {
            writeError(response, HttpStatus.UNAUTHORIZED, "Authentication required");
            return;
        }

        String rawId = request.getHeader(HEADER_USER_ID);
        String role = request.getHeader(HEADER_ROLE);
        if (rawId == null || rawId.isBlank() || role == null || role.isBlank()) {
            writeError(response, HttpStatus.UNAUTHORIZED, "Authentication required");
            return;
        }

        try {
            request.setAttribute(ATTR_USER_ID, Long.parseLong(rawId.trim()));
        } catch (NumberFormatException e) {
            writeError(response, HttpStatus.UNAUTHORIZED, "Invalid authentication identity");
            return;
        }
        request.setAttribute(ATTR_USER_ROLE, role.trim());
        chain.doFilter(request, response);
    }

    private boolean matchesSecret(String supplied) {
        if (internalKey.isEmpty() || supplied == null || supplied.isBlank()) return false;
        return MessageDigest.isEqual(
            internalKey.getBytes(StandardCharsets.UTF_8),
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

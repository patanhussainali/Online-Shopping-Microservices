package com.ecommerce.userservice.security;

import com.ecommerce.userservice.entity.User;
import com.ecommerce.userservice.exception.GlobalExceptionHandler.ErrorBody;
import com.ecommerce.userservice.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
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
import java.util.Optional;
import java.util.regex.Pattern;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    public static final String ATTR_USER_ID = "authenticatedUserId";
    public static final String ATTR_USER_ROLE = "authenticatedUserRole";
    public static final String ATTR_INTERNAL_SERVICE = "internalServiceCall";
    public static final String INTERNAL_KEY_HEADER = "X-Internal-Service-Key";

    private static final Pattern SINGLE_USER_PATH = Pattern.compile("^/api/users/\\d+$");

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;
    private final String cookieName;
    private final String internalServiceKey;

    public JwtAuthFilter(
        JwtService jwtService,
        UserRepository userRepository,
        ObjectMapper objectMapper,
        @Value("${jwt.cookie-name:KINGMIX_AUTH}") String cookieName,
        @Value("${internal.service-key:}") String internalServiceKey
    ) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.objectMapper = objectMapper;
        this.cookieName = cookieName;
        this.internalServiceKey = internalServiceKey == null ? "" : internalServiceKey.trim();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
        throws ServletException, IOException {
        String method = request.getMethod();
        String path = request.getRequestURI();

        if (!path.startsWith("/api/users") || "OPTIONS".equalsIgnoreCase(method)) {
            chain.doFilter(request, response);
            return;
        }

        if (isPublicEndpoint(method, path)) {
            tryAttachAuthenticatedUser(request);
            chain.doFilter(request, response);
            return;
        }

        if ("GET".equalsIgnoreCase(method) && SINGLE_USER_PATH.matcher(path).matches() && hasValidInternalKey(request)) {
            request.setAttribute(ATTR_INTERNAL_SERVICE, Boolean.TRUE);
            chain.doFilter(request, response);
            return;
        }

        Optional<User> authenticated = resolveAuthenticatedUser(request);
        if (authenticated.isEmpty()) {
            writeError(response, HttpStatus.UNAUTHORIZED, "Authentication required");
            return;
        }

        User user = authenticated.get();
        if (!user.isActive()) {
            writeError(response, HttpStatus.FORBIDDEN, "Account is disabled");
            return;
        }

        request.setAttribute(ATTR_USER_ID, user.getId());
        request.setAttribute(ATTR_USER_ROLE, user.getRole());
        chain.doFilter(request, response);
    }

    private boolean isPublicEndpoint(String method, String path) {
        if ("POST".equalsIgnoreCase(method)) {
            return "/api/users".equals(path)
                || "/api/users/auth/register".equals(path)
                || "/api/users/auth/login".equals(path)
                || "/api/users/auth/logout".equals(path);
        }
        return false;
    }

    private void tryAttachAuthenticatedUser(HttpServletRequest request) {
        resolveAuthenticatedUser(request).ifPresent(user -> {
            request.setAttribute(ATTR_USER_ID, user.getId());
            request.setAttribute(ATTR_USER_ROLE, user.getRole());
        });
    }

    private Optional<User> resolveAuthenticatedUser(HttpServletRequest request) {
        String token = extractToken(request);
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        Optional<JwtService.TokenClaims> claimsOpt = jwtService.parseAndValidate(token);
        if (claimsOpt.isEmpty()) {
            return Optional.empty();
        }
        JwtService.TokenClaims claims = claimsOpt.get();
        return userRepository.findById(claims.userId())
            .filter(user -> user.getTokenVersion() == claims.tokenVersion());
    }

    private String extractToken(HttpServletRequest request) {
        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String bearer = authHeader.substring(7).trim();
            if (!bearer.isEmpty()) {
                return bearer;
            }
        }
        Cookie[] cookies = request.getCookies();
        if (cookies != null) {
            for (Cookie cookie : cookies) {
                if (cookieName.equals(cookie.getName()) && cookie.getValue() != null && !cookie.getValue().isBlank()) {
                    return cookie.getValue().trim();
                }
            }
        }
        return null;
    }

    private boolean hasValidInternalKey(HttpServletRequest request) {
        if (internalServiceKey.isEmpty()) {
            return false;
        }
        String supplied = request.getHeader(INTERNAL_KEY_HEADER);
        if (supplied == null || supplied.isBlank()) {
            return false;
        }
        return MessageDigest.isEqual(
            internalServiceKey.getBytes(StandardCharsets.UTF_8),
            supplied.trim().getBytes(StandardCharsets.UTF_8)
        );
    }

    private void writeError(HttpServletResponse response, HttpStatus status, String message) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        ErrorBody body = new ErrorBody(Instant.now(), status.value(), message, Map.of());
        objectMapper.writeValue(response.getOutputStream(), body);
    }
}

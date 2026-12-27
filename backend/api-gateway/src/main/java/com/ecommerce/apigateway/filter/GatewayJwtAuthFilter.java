package com.ecommerce.apigateway.filter;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpCookie;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;

@Component
public class GatewayJwtAuthFilter implements GlobalFilter, Ordered {

    public static final String HEADER_USER_ID = "X-Auth-User-Id";
    public static final String HEADER_USER_ROLE = "X-Auth-User-Role";
    public static final String HEADER_GATEWAY_SECRET = "X-Gateway-Secret";
    public static final String HEADER_INTERNAL_KEY = "X-Internal-Service-Key";

    private static final Pattern PRODUCT_ITEM = Pattern.compile("^/api/products/\\d+$");
    private static final Pattern USER_STATUS = Pattern.compile("^/api/users/\\d+/status$");
    private static final Pattern ORDER_STATUS = Pattern.compile("^/api/orders/\\d+/status$");
    private static final Pattern PAYMENT_REFUND = Pattern.compile("^/api/payments/\\d+/refund$");
    private static final Base64.Decoder URL_DECODER = Base64.getUrlDecoder();

    private record Claims(String userId, String role) {}

    private final byte[] secretKey;
    private final String issuer;
    private final String cookieName;
    private final String gatewaySecret;
    private final ObjectMapper mapper;

    public GatewayJwtAuthFilter(
        @Value("${jwt.secret:}") String secret,
        @Value("${jwt.issuer:kingmix-user-service}") String issuer,
        @Value("${jwt.cookie-name:KINGMIX_AUTH}") String cookieName,
        @Value("${internal.service-key:}") String gatewaySecret,
        ObjectMapper mapper
    ) {
        this.secretKey = decodeSecret(secret);
        this.issuer = issuer;
        this.cookieName = cookieName;
        this.gatewaySecret = gatewaySecret == null ? "" : gatewaySecret.trim();
        this.mapper = mapper;
    }

    @Override
    public int getOrder() {
        return -2;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        HttpMethod method = request.getMethod();
        String path = request.getPath().value();

        ServerHttpRequest.Builder sanitized = request.mutate().headers(h -> {
            h.remove(HEADER_USER_ID);
            h.remove(HEADER_USER_ROLE);
            h.remove(HEADER_GATEWAY_SECRET);
            h.remove(HEADER_INTERNAL_KEY);
        });

        if (method == HttpMethod.OPTIONS || !path.startsWith("/api/")) {
            return chain.filter(exchange.mutate().request(sanitized.build()).build());
        }

        Optional<Claims> claims = extractToken(request).flatMap(this::parseAndValidate);

        if (isPublic(method, path)) {
            claims.ifPresent(c -> applyAuthHeaders(sanitized, c));
            return chain.filter(exchange.mutate().request(sanitized.build()).build());
        }

        if (claims.isEmpty()) {
            return writeError(exchange, HttpStatus.UNAUTHORIZED, "Authentication required");
        }

        Claims user = claims.get();
        if (isAdminOnly(method, path) && !"ADMIN".equalsIgnoreCase(user.role())) {
            return writeError(exchange, HttpStatus.FORBIDDEN, "Administrator access required");
        }

        applyAuthHeaders(sanitized, user);
        return chain.filter(exchange.mutate().request(sanitized.build()).build());
    }

    private void applyAuthHeaders(ServerHttpRequest.Builder builder, Claims claims) {
        builder.header(HEADER_USER_ID, claims.userId());
        builder.header(HEADER_USER_ROLE, claims.role());
        if (!gatewaySecret.isEmpty()) {
            builder.header(HEADER_GATEWAY_SECRET, gatewaySecret);
        }
    }

    private boolean isPublic(HttpMethod method, String path) {
        if (method == HttpMethod.GET) {
            return "/api/products".equals(path) || PRODUCT_ITEM.matcher(path).matches();
        }
        if (method == HttpMethod.POST) {
            return "/api/users".equals(path)
                || "/api/users/auth/register".equals(path)
                || "/api/users/auth/login".equals(path)
                || "/api/users/auth/logout".equals(path);
        }
        return false;
    }

    private boolean isAdminOnly(HttpMethod method, String path) {
        if (path.startsWith("/api/products")) {
            return method == HttpMethod.POST || method == HttpMethod.PUT || method == HttpMethod.DELETE;
        }
        if ("/api/users".equals(path) && method == HttpMethod.GET) return true;
        if ("/api/users/admin/create".equals(path) && method == HttpMethod.POST) return true;
        if (USER_STATUS.matcher(path).matches() && method == HttpMethod.PATCH) return true;
        if ("/api/orders".equals(path) && method == HttpMethod.GET) return true;
        if (ORDER_STATUS.matcher(path).matches() && method == HttpMethod.PATCH) return true;
        if ("/api/payments".equals(path) && method == HttpMethod.GET) return true;
        if (PAYMENT_REFUND.matcher(path).matches() && method == HttpMethod.POST) return true;
        return false;
    }

    private Optional<String> extractToken(ServerHttpRequest request) {
        String auth = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (auth != null && auth.startsWith("Bearer ")) {
            String token = auth.substring(7).trim();
            if (!token.isEmpty()) return Optional.of(token);
        }
        HttpCookie cookie = request.getCookies().getFirst(cookieName);
        if (cookie != null && !cookie.getValue().isBlank()) {
            return Optional.of(cookie.getValue().trim());
        }
        return Optional.empty();
    }

    private Optional<Claims> parseAndValidate(String token) {
        if (secretKey.length < 32) return Optional.empty();
        String[] parts = token.split("\\.");
        if (parts.length != 3) return Optional.empty();
        try {
            String signingInput = parts[0] + "." + parts[1];
            byte[] providedSig = URL_DECODER.decode(parts[2]);
            byte[] expectedSig = sign(signingInput);
            if (!MessageDigest.isEqual(providedSig, expectedSig)) return Optional.empty();
            JsonNode header = mapper.readTree(URL_DECODER.decode(parts[0]));
            if (!"HS256".equals(header.path("alg").asText())) return Optional.empty();
            JsonNode payload = mapper.readTree(URL_DECODER.decode(parts[1]));
            if (!issuer.equals(payload.path("iss").asText())) return Optional.empty();
            Instant exp = Instant.ofEpochSecond(payload.path("exp").asLong(0));
            if (!exp.isAfter(Instant.now())) return Optional.empty();
            String sub = payload.path("sub").asText("");
            String role = payload.path("role").asText("");
            if (sub.isBlank() || role.isBlank()) return Optional.empty();
            return Optional.of(new Claims(sub, role));
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    private byte[] sign(String input) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secretKey, "HmacSHA256"));
        return mac.doFinal(input.getBytes(StandardCharsets.UTF_8));
    }

    private byte[] decodeSecret(String secret) {
        if (secret == null || secret.isBlank()) return new byte[0];
        try { return Base64.getDecoder().decode(secret.trim()); }
        catch (IllegalArgumentException ignored) { return secret.getBytes(StandardCharsets.UTF_8); }
    }

    private Mono<Void> writeError(ServerWebExchange exchange, HttpStatus status, String message) {
        var response = exchange.getResponse();
        response.setStatusCode(status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        try {
            byte[] bytes = mapper.writeValueAsBytes(Map.of(
                "timestamp", Instant.now().toString(),
                "status", status.value(),
                "message", message,
                "path", exchange.getRequest().getPath().value()
            ));
            DataBuffer buffer = response.bufferFactory().wrap(bytes);
            return response.writeWith(Mono.just(buffer));
        } catch (Exception e) {
            return Mono.error(e);
        }
    }
}

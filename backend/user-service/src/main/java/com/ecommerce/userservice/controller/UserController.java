package com.ecommerce.userservice.controller;

import com.ecommerce.userservice.dto.*;
import com.ecommerce.userservice.exception.ForbiddenException;
import com.ecommerce.userservice.security.JwtAuthFilter;
import com.ecommerce.userservice.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import java.net.URI;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService service;
    private final String cookieName;
    private final boolean cookieSecure;

    public UserController(
        UserService service,
        @Value("${jwt.cookie-name:KINGMIX_AUTH}") String cookieName,
        @Value("${jwt.cookie-secure:false}") boolean cookieSecure
    ) {
        this.service = service;
        this.cookieName = cookieName;
        this.cookieSecure = cookieSecure;
    }

    @PostMapping("/auth/register")
    public ResponseEntity<UserResponse> registerAuth(@Valid @RequestBody RegisterRequest request) {
        UserResponse created = service.registerWithConfirmation(request);
        URI location = ServletUriComponentsBuilder.fromCurrentContextPath()
            .path("/api/users/{id}")
            .buildAndExpand(created.id())
            .toUri();
        return ResponseEntity.created(location).body(created);
    }

    @PostMapping("/auth/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        UserService.LoginResult result = service.authenticate(request);
        ResponseCookie cookie = buildAuthCookie(
            result.issuedToken().token(),
            result.rememberMe() ? result.issuedToken().ttlSeconds() : -1
        );
        return ResponseEntity.ok()
            .header(HttpHeaders.SET_COOKIE, cookie.toString())
            .body(result.response());
    }

    @PostMapping("/auth/logout")
    public ResponseEntity<Map<String, String>> logout(HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(JwtAuthFilter.ATTR_USER_ID);
        service.logout(userId);
        return ResponseEntity.ok()
            .header(HttpHeaders.SET_COOKIE, clearAuthCookie().toString())
            .body(Map.of("message", "Logged out successfully"));
    }

    @GetMapping("/auth/me")
    public UserResponse me(HttpServletRequest request) {
        return service.getProfile(requireUserId(request));
    }

    @PutMapping("/me")
    public UserResponse updateMe(@Valid @RequestBody ProfileUpdateRequest request, HttpServletRequest httpRequest) {
        return service.updateProfile(requireUserId(httpRequest), request);
    }

    @PatchMapping("/me/password")
    public ResponseEntity<AuthResponse> changePassword(
        @Valid @RequestBody PasswordChangeRequest request,
        HttpServletRequest httpRequest
    ) {
        UserService.LoginResult result = service.changePassword(requireUserId(httpRequest), request);
        ResponseCookie cookie = buildAuthCookie(result.issuedToken().token(), -1);
        return ResponseEntity.ok()
            .header(HttpHeaders.SET_COOKIE, cookie.toString())
            .body(result.response());
    }

    @PostMapping
    public ResponseEntity<UserResponse> register(@Valid @RequestBody UserRequest request) {
        UserResponse created = service.register(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
            .path("/{id}")
            .buildAndExpand(created.id())
            .toUri();
        return ResponseEntity.created(location).body(created);
    }

    @GetMapping
    public List<UserResponse> findAll(HttpServletRequest request) {
        requireAdmin(request);
        return service.findAll();
    }

    @PostMapping("/admin/create")
    public ResponseEntity<UserResponse> createAdmin(@Valid @RequestBody RegisterRequest request, HttpServletRequest httpRequest) {
        requireAdmin(httpRequest);
        UserResponse created = service.registerAdmin(request);
        URI location = ServletUriComponentsBuilder.fromCurrentContextPath()
            .path("/api/users/{id}")
            .buildAndExpand(created.id())
            .toUri();
        return ResponseEntity.created(location).body(created);
    }

    @PatchMapping("/{id}/status")
    public UserResponse updateStatus(@PathVariable Long id, @Valid @RequestBody UserStatusRequest request, HttpServletRequest httpRequest) {
        requireAdmin(httpRequest);
        Long authUserId = requireUserId(httpRequest);
        if (id.equals(authUserId) && !request.active()) {
            throw new com.ecommerce.userservice.exception.BadRequestException("Administrators cannot deactivate their own account");
        }
        return service.updateStatus(id, request.active());
    }

    @GetMapping("/{id}")
    public UserResponse findById(@PathVariable Long id, HttpServletRequest request) {
        if (Boolean.TRUE.equals(request.getAttribute(JwtAuthFilter.ATTR_INTERNAL_SERVICE))) {
            return service.findById(id);
        }
        requireOwnerOrAdmin(request, id);
        return service.findById(id);
    }

    @PutMapping("/{id}")
    public UserResponse update(@PathVariable Long id, @Valid @RequestBody UserRequest request, HttpServletRequest httpRequest) {
        requireOwnerOrAdmin(httpRequest, id);
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id, HttpServletRequest httpRequest) {
        requireOwnerOrAdmin(httpRequest, id);
        service.delete(id);
        Long authUserId = (Long) httpRequest.getAttribute(JwtAuthFilter.ATTR_USER_ID);
        if (id.equals(authUserId)) {
            return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, clearAuthCookie().toString())
                .build();
        }
        return ResponseEntity.noContent().build();
    }

    private Long requireUserId(HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(JwtAuthFilter.ATTR_USER_ID);
        if (userId == null) {
            throw new ForbiddenException("Access denied");
        }
        return userId;
    }

    private void requireOwnerOrAdmin(HttpServletRequest request, Long targetUserId) {
        Long authUserId = requireUserId(request);
        String role = (String) request.getAttribute(JwtAuthFilter.ATTR_USER_ROLE);
        if (!targetUserId.equals(authUserId) && !"ADMIN".equalsIgnoreCase(role)) {
            throw new ForbiddenException("You do not have permission to access this user account");
        }
    }

    private void requireAdmin(HttpServletRequest request) {
        String role = (String) request.getAttribute(JwtAuthFilter.ATTR_USER_ROLE);
        if (!"ADMIN".equalsIgnoreCase(role)) {
            throw new ForbiddenException("Administrator access is required");
        }
    }

    private ResponseCookie buildAuthCookie(String token, long maxAgeSeconds) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(cookieName, token)
            .httpOnly(true)
            .secure(cookieSecure)
            .sameSite("Lax")
            .path("/");
        if (maxAgeSeconds > 0) {
            builder.maxAge(maxAgeSeconds);
        }
        return builder.build();
    }

    private ResponseCookie clearAuthCookie() {
        return ResponseCookie.from(cookieName, "")
            .httpOnly(true)
            .secure(cookieSecure)
            .sameSite("Lax")
            .path("/")
            .maxAge(0)
            .build();
    }
}

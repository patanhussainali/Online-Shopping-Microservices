package com.ecommerce.userservice.service;

import com.ecommerce.userservice.dto.*;
import com.ecommerce.userservice.entity.User;
import com.ecommerce.userservice.exception.*;
import com.ecommerce.userservice.repository.UserRepository;
import com.ecommerce.userservice.security.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Locale;

@Service
@Transactional
public class UserService {

    public record LoginResult(AuthResponse response, JwtService.IssuedToken issuedToken, boolean rememberMe) {}

    private final UserRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public UserService(UserRepository repository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public UserResponse register(UserRequest request) {
        String normalizedEmail = normalizeEmail(request.email());
        if (repository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new DuplicateEmailException(normalizedEmail);
        }
        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setPhoneNumber(request.phoneNumber().trim());
        user.setAddress(request.address().trim());
        user.setRole("CUSTOMER");
        user.setActive(true);
        return UserResponse.from(repository.save(user));
    }

    public UserResponse registerWithConfirmation(RegisterRequest request) {
        if (!request.password().equals(request.confirmPassword())) {
            throw new BadRequestException("Passwords do not match");
        }
        return register(new UserRequest(
            request.fullName(),
            request.email(),
            request.password(),
            request.phoneNumber(),
            request.address()
        ));
    }

    public UserResponse registerAdmin(RegisterRequest request) {
        if (!request.password().equals(request.confirmPassword())) {
            throw new BadRequestException("Passwords do not match");
        }
        String normalizedEmail = normalizeEmail(request.email());
        if (repository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new DuplicateEmailException(normalizedEmail);
        }
        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setPhoneNumber(request.phoneNumber().trim());
        user.setAddress(request.address().trim());
        user.setRole("ADMIN");
        user.setActive(true);
        return UserResponse.from(repository.save(user));
    }

    public boolean bootstrapAdminIfAbsent(String fullName, String email, String password, String phoneNumber, String address) {
        if (repository.countByRoleIgnoreCase("ADMIN") > 0) {
            return false;
        }
        String normalizedEmail = normalizeEmail(email);
        if (repository.existsByEmailIgnoreCase(normalizedEmail)) {
            return false;
        }
        User admin = new User();
        admin.setFullName(fullName.trim());
        admin.setEmail(normalizedEmail);
        admin.setPassword(passwordEncoder.encode(password));
        admin.setPhoneNumber(phoneNumber.trim());
        admin.setAddress(address.trim());
        admin.setRole("ADMIN");
        admin.setActive(true);
        repository.save(admin);
        return true;
    }

    public UserResponse updateStatus(Long id, boolean active) {
        User user = findEntity(id);
        user.setActive(active);
        if (!active) {
            user.incrementTokenVersion();
        }
        return UserResponse.from(repository.save(user));
    }

    @Transactional(readOnly = true)
    public LoginResult authenticate(LoginRequest request) {
        String normalizedEmail = normalizeEmail(request.email());
        User user = repository.findByEmailIgnoreCase(normalizedEmail)
            .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));
        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            throw new InvalidCredentialsException("Invalid email or password");
        }
        if (!user.isActive()) {
            throw new ForbiddenException("Account is disabled");
        }
        JwtService.IssuedToken issued = jwtService.issue(user, request.rememberMe());
        AuthResponse response = new AuthResponse(true, UserResponse.from(user), issued.expiresAt());
        return new LoginResult(response, issued, request.rememberMe());
    }

    public void logout(Long authenticatedUserId) {
        if (authenticatedUserId == null) {
            return;
        }
        repository.findById(authenticatedUserId).ifPresent(user -> {
            user.incrementTokenVersion();
            repository.save(user);
        });
    }

    @Transactional(readOnly = true)
    public UserResponse getProfile(Long userId) {
        return UserResponse.from(findEntity(userId));
    }

    public UserResponse updateProfile(Long userId, ProfileUpdateRequest request) {
        User user = findEntity(userId);
        String normalizedEmail = normalizeEmail(request.email());
        if (repository.existsByEmailIgnoreCaseAndIdNot(normalizedEmail, userId)) {
            throw new DuplicateEmailException(normalizedEmail);
        }
        user.setFullName(request.fullName().trim());
        user.setEmail(normalizedEmail);
        user.setPhoneNumber(request.phoneNumber().trim());
        user.setAddress(request.address().trim());
        return UserResponse.from(repository.save(user));
    }

    public LoginResult changePassword(Long userId, PasswordChangeRequest request) {
        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new BadRequestException("New password and confirm password do not match");
        }
        User user = findEntity(userId);
        if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
            throw new InvalidCredentialsException("Current password is incorrect");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPassword())) {
            throw new BadRequestException("New password must be different from the current password");
        }
        user.setPassword(passwordEncoder.encode(request.newPassword()));
        user.incrementTokenVersion();
        User saved = repository.save(user);
        JwtService.IssuedToken issued = jwtService.issue(saved, false);
        return new LoginResult(new AuthResponse(true, UserResponse.from(saved), issued.expiresAt()), issued, false);
    }

    @Transactional(readOnly = true)
    public List<UserResponse> findAll() {
        return repository.findAll().stream()
            .map(UserResponse::from)
            .toList();
    }

    @Transactional(readOnly = true)
    public UserResponse findById(Long id) {
        return UserResponse.from(findEntity(id));
    }

    public UserResponse update(Long id, UserRequest request) {
        User user = findEntity(id);
        String normalizedEmail = normalizeEmail(request.email());
        if (repository.existsByEmailIgnoreCaseAndIdNot(normalizedEmail, id)) {
            throw new DuplicateEmailException(normalizedEmail);
        }
        user.setFullName(request.fullName().trim());
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setPhoneNumber(request.phoneNumber().trim());
        user.setAddress(request.address().trim());
        user.incrementTokenVersion();
        return UserResponse.from(repository.save(user));
    }

    public void delete(Long id) {
        repository.delete(findEntity(id));
    }

    private User findEntity(Long id) {
        return repository.findById(id)
            .orElseThrow(() -> new UserNotFoundException(id));
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}

package com.ecommerce.userservice.config;

import com.ecommerce.userservice.service.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class AdminBootstrapRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapRunner.class);

    private final UserService userService;
    private final boolean enabled;
    private final String fullName;
    private final String email;
    private final String password;
    private final String phoneNumber;
    private final String address;

    public AdminBootstrapRunner(
        UserService userService,
        @Value("${admin.bootstrap.enabled:false}") boolean enabled,
        @Value("${admin.bootstrap.full-name:Store Administrator}") String fullName,
        @Value("${admin.bootstrap.email:}") String email,
        @Value("${admin.bootstrap.password:}") String password,
        @Value("${admin.bootstrap.phone-number:9000000000}") String phoneNumber,
        @Value("${admin.bootstrap.address:KingMix Headquarters}") String address
    ) {
        this.userService = userService;
        this.enabled = enabled;
        this.fullName = fullName;
        this.email = email;
        this.password = password;
        this.phoneNumber = phoneNumber;
        this.address = address;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled || email == null || email.isBlank() || password == null || password.isBlank()) {
            return;
        }
        boolean created = userService.bootstrapAdminIfAbsent(fullName, email, password, phoneNumber, address);
        if (created) {
            log.info("Initial ADMIN account provisioned for {}", email.trim().toLowerCase());
        }
    }
}

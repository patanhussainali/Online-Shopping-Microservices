package com.ecommerce.paymentservice.dto;

import com.ecommerce.paymentservice.entity.*;
import jakarta.validation.constraints.*;

public record PaymentRequest(@NotNull @Positive Long orderId, @NotNull PaymentMethod paymentMethod,
                             SimulationOutcome simulationOutcome) {}

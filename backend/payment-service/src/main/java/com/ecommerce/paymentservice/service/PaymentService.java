package com.ecommerce.paymentservice.service;

import com.ecommerce.paymentservice.client.OrderClient;
import com.ecommerce.paymentservice.dto.*;
import com.ecommerce.paymentservice.entity.*;
import com.ecommerce.paymentservice.exception.*;
import com.ecommerce.paymentservice.repository.PaymentRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Set;

@Service
@Transactional
public class PaymentService {
    private final PaymentRepository repository;
    private final OrderClient orders;
    private final SimulationOutcome defaultOutcome;
    public PaymentService(PaymentRepository repository, OrderClient orders,
                          @Value("${simulation.default-outcome}") SimulationOutcome defaultOutcome) {
        this.repository = repository; this.orders = orders; this.defaultOutcome = defaultOutcome;
    }

    public PaymentResponse process(PaymentRequest request, Long authUserId, boolean isAdmin) {
        if (repository.existsByOrderId(request.orderId()))
            throw new InvalidPaymentException(HttpStatus.CONFLICT, "A payment already exists for this order");
        var order = orders.get(request.orderId());
        if (!isAdmin && !authUserId.equals(order.userId()))
            throw new InvalidPaymentException(HttpStatus.FORBIDDEN, "You do not have permission to pay for this order");
        if (!Set.of("PLACED", "CONFIRMED").contains(order.orderStatus()))
            throw new InvalidPaymentException(HttpStatus.CONFLICT, "Order is not eligible for payment: " + order.orderStatus());
        // The unique order_id constraint also resolves simultaneous requests.
        var payment = repository.saveAndFlush(new Payment(order.id(), order.userId(), order.totalAmount(), request.paymentMethod()));
        payment.complete(request.simulationOutcome() == null ? defaultOutcome : request.simulationOutcome());
        repository.flush();
        return PaymentResponse.from(payment);
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> all() {
        return repository.findAll(Sort.by(Sort.Direction.DESC, "id")).stream().map(PaymentResponse::from).toList();
    }
    @Transactional(readOnly = true)
    public PaymentResponse one(Long id) { return PaymentResponse.from(find(id)); }
    @Transactional(readOnly = true)
    public List<PaymentResponse> byOrder(Long orderId) {
        return repository.findByOrderIdOrderByIdDesc(orderId).stream().map(PaymentResponse::from).toList();
    }
    @Transactional(readOnly = true)
    public List<PaymentResponse> byUser(Long userId) {
        return repository.findByUserIdOrderByIdDesc(userId).stream().map(PaymentResponse::from).toList();
    }
    @Transactional(readOnly = true)
    public PaymentResponse.Status status(Long id) {
        var p = find(id);
        return new PaymentResponse.Status(p.getId(), p.getOrderId(), p.getPaymentStatus());
    }
    public RefundResponse refund(Long id) {
        var payment = repository.findForUpdate(id).orElseThrow(() -> new PaymentNotFoundException(id));
        if (payment.getPaymentStatus() == PaymentStatus.REFUNDED)
            throw new InvalidPaymentException(HttpStatus.CONFLICT, "Payment has already been refunded");
        if (payment.getPaymentStatus() != PaymentStatus.SUCCESS)
            throw new InvalidPaymentException(HttpStatus.CONFLICT, "Only successful payments can be refunded");
        payment.refund();
        repository.flush();
        return new RefundResponse(id, payment.getRefundReference(), payment.getPaymentStatus(), payment.getRefundedAt());
    }
    private Payment find(Long id) {
        return repository.findById(id).orElseThrow(() -> new PaymentNotFoundException(id));
    }
}

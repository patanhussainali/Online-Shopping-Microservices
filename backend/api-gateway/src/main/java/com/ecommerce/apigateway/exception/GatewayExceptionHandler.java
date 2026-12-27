package com.ecommerce.apigateway.exception;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.netty.handler.timeout.ReadTimeoutException;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.*;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.ServerWebInputException;
import org.springframework.web.server.WebExceptionHandler;
import reactor.core.publisher.Mono;
import java.net.ConnectException;
import java.time.Instant;
import java.util.concurrent.TimeoutException;

@Component
@Order(-2)
public class GatewayExceptionHandler implements WebExceptionHandler {
    private final ObjectMapper mapper;
    public GatewayExceptionHandler(ObjectMapper mapper) { this.mapper = mapper; }
    public record ErrorBody(Instant timestamp, int status, String message, String path) {}

    @Override
    public Mono<Void> handle(ServerWebExchange exchange, Throwable error) {
        var response = exchange.getResponse();
        if (response.isCommitted()) return Mono.error(error);
        HttpStatusCode status = HttpStatus.INTERNAL_SERVER_ERROR;
        if (error instanceof ResponseStatusException e) status = e.getStatusCode();
        else if (error instanceof ServerWebInputException) status = HttpStatus.BAD_REQUEST;
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof TimeoutException || cause instanceof ReadTimeoutException) {
                status = HttpStatus.GATEWAY_TIMEOUT;
                break;
            }
            if (cause instanceof ConnectException) status = HttpStatus.SERVICE_UNAVAILABLE;
        }
        String message = switch (status.value()) {
            case 400 -> "Invalid request";
            case 404 -> "Route not found";
            case 503 -> "Service unavailable";
            case 504 -> "Service timed out";
            default -> status.is4xxClientError() ? "Request could not be routed" : "Gateway error";
        };
        byte[] bytes;
        try {
            bytes = mapper.writeValueAsBytes(new ErrorBody(Instant.now(), status.value(), message,
                exchange.getRequest().getPath().value()));
        } catch (JsonProcessingException e) { return Mono.error(e); }
        response.setStatusCode(status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        DataBuffer buffer = response.bufferFactory().wrap(bytes);
        return response.writeWith(Mono.just(buffer));
    }
}

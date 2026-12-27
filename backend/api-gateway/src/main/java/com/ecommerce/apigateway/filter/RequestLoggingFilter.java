package com.ecommerce.apigateway.filter;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.stereotype.Component;
import org.springframework.http.HttpStatusCode;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;
import java.util.concurrent.TimeUnit;

@Component
public class RequestLoggingFilter implements WebFilter, Ordered {
    private static final Logger log = LoggerFactory.getLogger(RequestLoggingFilter.class);
    @Override public int getOrder() { return -1; }
    @Override
    public Mono<Void> filter(ServerWebExchange exchange, WebFilterChain chain) {
        long started = System.nanoTime();
        exchange.getResponse().beforeCommit(() -> {
            HttpStatusCode status = exchange.getResponse().getStatusCode();
            long elapsed = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started);
            log.info("{} {} status={} durationMs={}", exchange.getRequest().getMethod(),
                exchange.getRequest().getPath().value(), status == null ? 200 : status.value(), elapsed);
            return Mono.empty();
        });
        return chain.filter(exchange);
    }
}

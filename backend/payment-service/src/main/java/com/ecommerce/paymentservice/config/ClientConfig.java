package com.ecommerce.paymentservice.config;

import io.netty.channel.ChannelOption;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.cloud.client.loadbalancer.LoadBalanced;
import org.springframework.context.annotation.*;
import org.springframework.http.client.reactive.ReactorClientHttpConnector;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.netty.http.client.HttpClient;
import java.time.Duration;

@Configuration
public class ClientConfig {
    @Bean
    @LoadBalanced
    @ConditionalOnProperty(name = "clients.discovery-enabled", havingValue = "true", matchIfMissing = true)
    WebClient.Builder discoveryClientBuilder(@Value("${clients.timeout-ms}") int timeout) {
        return createBuilder(timeout);
    }

    @Bean
    @ConditionalOnProperty(name = "clients.discovery-enabled", havingValue = "false")
    WebClient.Builder directClientBuilder(@Value("${clients.timeout-ms}") int timeout) {
        return createBuilder(timeout);
    }

    private WebClient.Builder createBuilder(int timeout) {
        var http = HttpClient.create().option(ChannelOption.CONNECT_TIMEOUT_MILLIS, timeout)
            .responseTimeout(Duration.ofMillis(timeout));
        return WebClient.builder().clientConnector(new ReactorClientHttpConnector(http));
    }
}

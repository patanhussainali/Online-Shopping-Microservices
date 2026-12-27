# Phase 5 — Eureka Discovery Server

The Discovery Server tracks the four independent services. Order Service uses the registry to locate Product and User Services. Payment Service uses it to locate Order Service.

## Versions

The project retains Spring Boot 3.4.5 and imports the Spring Cloud 2024.0.3 BOM. The [Spring Cloud compatibility table](https://spring.io/projects/spring-cloud/) maps the 2024.0 release train to Boot 3.4.x. That train is end-of-life. A future upgrade should move Boot and Cloud together.

## Files

- `backend/discovery-server/pom.xml` manages the server dependencies and Cloud BOM.
- `backend/discovery-server/src/main/java/com/ecommerce/discoveryserver/DiscoveryServerApplication.java` starts Spring Boot with `@EnableEurekaServer`.
- `backend/discovery-server/src/main/resources/application.properties` configures the registry.
- Each business service adds the Eureka client and Actuator dependencies. Order and Payment also use Spring Cloud LoadBalancer with their existing WebClient clients.

## Server properties

| Property | Purpose |
| --- | --- |
| `spring.application.name` | Names the discovery application. |
| `server.port` | Runs the dashboard and registry on 8761. |
| `eureka.client.register-with-eureka=false` | Keeps this standalone server from registering itself. |
| `eureka.client.fetch-registry=false` | Avoids fetching a registry from another server. |
| `eureka.server.enable-self-preservation=true` | Retains instances during a suspected interruption in heartbeats. |

Clients register automatically, send heartbeats and deregister on graceful shutdown. Actuator supplies health information. A sudden stop can leave an instance visible until its lease expires, and self-preservation can delay eviction.

## Startup

Start Docker Desktop and run the complete backend from the repository root.

```powershell
.\start-all.ps1
```

Discovery starts first. The four business services and Gateway register as clients. Press Ctrl+C in the owning terminal to stop the backend, or run `.\start-all.ps1 -Stop` in another terminal. Docker is left running.
## Verify

Open http://localhost:8761. Under registered instances, expect PRODUCT-SERVICE on 8081, USER-SERVICE on 8082, ORDER-SERVICE on 8083 and PAYMENT-SERVICE on 8084, each UP.

Import `backend/postman/discovery-smoke.json` and run it. It checks the registry entries and the four existing list endpoints. Registration and dashboard caches can take about 30 seconds to refresh.

Place an order using an existing user and product, then submit a simulated payment for that order. These calls exercise discovery through the Order and Payment WebClient builders. Their default URLs are `http://product-service`, `http://user-service` and `http://order-service`.

Restart a service and check its registration again. Each local instance uses its application name and port as its instance ID.

## Local direct-URL mode

For an isolated run without Eureka, set `EUREKA_CLIENT_ENABLED=false` in the service terminal. For Order or Payment also set `CLIENT_DISCOVERY_ENABLED=false` and provide the corresponding direct URLs through `PRODUCT_SERVICE_URL`, `USER_SERVICE_URL` or `ORDER_SERVICE_URL`.

## Troubleshooting

- **Connection refused** — Start the server first and check `EUREKA_URL`, which defaults to `http://localhost:8761/eureka/`.
- **Missing service** — Check the client startup log for registration status 204 and wait for the registry cache to refresh.
- **Wrong name** — Check `spring.application.name` in that service's properties.
- **Port in use** — Stop the previous instance before starting another on the same port.
- **Version mismatch** — Keep the Boot 3.4.x and Cloud 2024.0.x versions aligned.
- **DOWN** — Check the service's `/actuator/health` response and its database connection.
- **Unexpected duplicates** — Stop old instances. For additional local instances, give each a distinct port and instance ID.

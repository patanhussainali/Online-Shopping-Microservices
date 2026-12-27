# Phase 6 — API Gateway

The reactive gateway forwards the four existing API families through Eureka. It runs on port 8080 and registers as API-GATEWAY.

## Configuration

The project uses Spring Boot 3.4.5 and Spring Cloud 2024.0.3, matching the other services. The [Spring Cloud compatibility table](https://spring.io/projects/spring-cloud/) maps 2024.0.x to Boot 3.4.x. This release train is end-of-life.

- `pom.xml` includes Spring Cloud Gateway, Eureka Client, LoadBalancer and Actuator. Gateway uses WebFlux and Netty.
- `src/main/java/com/ecommerce/apigateway/ApiGatewayApplication.java` starts the application.
- `src/main/resources/application.yml` defines the routes, Eureka URL and timeouts.
- `filter/RequestLoggingFilter.java` logs the method, path, response status and elapsed time. It does not read request bodies or headers.
- `exception/GatewayExceptionHandler.java` formats gateway errors as JSON.

The four routes use `lb://` service names. No path rewrite is applied. Methods, query strings, request bodies and downstream response statuses are forwarded.

The default Eureka address is `http://localhost:8761/eureka/`. Override it with `EUREKA_URL`. The connection timeout is 3 seconds and the response timeout is 5 seconds.

The local frontend uses its same-origin Node proxy to reach the gateway. Set `API_GATEWAY_URL` in the frontend terminal to override the default `http://localhost:8080`. Cross-origin browser access is not configured in this implementation.

## Start

From the repository root, start Docker Desktop and run the attached backend launcher.

```powershell
.\start-all.ps1
```

The launcher starts Discovery, the four business services, then Gateway. Press Ctrl+C in its terminal to stop its processes. Use `.\start-all.ps1 -Stop` from another terminal to request shutdown. The gateway has no database.

Start the frontend separately with `cd frontend` and `npm run dev`.
## Verify

Open http://localhost:8761 and check that API-GATEWAY and the four business services are UP. Registration can take about 30 seconds to appear in the cached dashboard.

Open http://localhost:8080/actuator/health. This reports the gateway's health. Check the Eureka dashboard and make requests to the routed endpoints to verify each downstream service.

Import `backend/postman/gateway.json` and run it in order. All requests use the gateway. The collection creates local test records for a product, user, order and simulated payment. The order is cancelled at the end. The records remain in the databases.

| Method | Gateway path | Expected result |
| --- | --- | --- |
| GET | `/api/products` | 200, product list |
| POST | `/api/products` | 201, created product |
| GET | `/api/users` | 200, user list |
| POST | `/api/users` | 201, created user |
| GET | `/api/orders` | 200, order list |
| POST | `/api/orders` | 201, created order |
| GET | `/api/payments` | 200, payment list |
| POST | `/api/payments` | 201, simulated payment |
| GET | `/api/unknown` | 404, route not found |
| GET | `/actuator/health` | 200, gateway health |

Example product body

```json
{"name":"Desk lamp","description":"LED lamp","price":19.99,"quantity":10}
```

Example order body using existing IDs

```json
{"userId":1,"items":[{"productId":1,"quantity":2}]}
```

Example payment body using a new order

```json
{"orderId":1,"paymentMethod":"UPI","simulationOutcome":"FAILED"}
```

For an unavailable target, temporarily stop Payment Service and run `backend/postman/gateway-unavailable.json`. Expect 503. Restart Payment Service afterward. Eureka may retain a stopped instance until its lease expires.

Gateway-generated errors contain a timestamp, status, message and path. For example

```json
{"timestamp":"2026-01-01T12:00:00Z","status":503,"message":"Service unavailable","path":"/api/payments"}
```

Responses produced by a business service retain that service's status and body.

## Troubleshooting

- If a route returns 503, check the target service and its Eureka registration.
- If a request times out, check the target application's logs and response time.
- If port 8080 is occupied, stop the previous gateway process.
- If registration fails, check `EUREKA_URL` and start the Discovery Server first.

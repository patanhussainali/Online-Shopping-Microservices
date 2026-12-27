# Phase 3 — Order Service

The Order Service runs independently on port 8083. It stores orders and their items in `orderdb` and reads product and customer information through the existing HTTP APIs.

## Setup

Install JDK 21, Maven and Docker Desktop. From the repository root run

```powershell
.\start-all.ps1
```

The launcher starts Discovery, User and Product before Order. Press Ctrl+C to stop the services it owns. Use `.\start-all.ps1 -Stop` from another terminal if needed.

The default database address is `jdbc:mysql://localhost:3309/orderdb`. The separate Compose project is `kingmix-order`. Its volume persists data across restarts. The SQL initialization script runs only when the volume is first initialized.

Optional environment settings include `PRODUCT_SERVICE_URL`, `USER_SERVICE_URL`, `SERVICE_TIMEOUT_MS` and `ORDER_SHOW_SQL`.
## Files and responsibilities

All Java paths below are relative to `backend/order-service/src/main/java/com/ecommerce/orderservice/`.

| File | Purpose |
| --- | --- |
| `OrderServiceApplication.java` | Starts Spring Boot. |
| `controller/OrderController.java` | Exposes the order endpoints. |
| `service/OrderService.java` | Validates dependencies, calculates totals and manages status transitions. |
| `entity/Order.java` | Maps an order and its item collection. |
| `entity/OrderItem.java` | Stores product name and price snapshots, quantity and subtotal. |
| `entity/OrderStatus.java` | Defines the lifecycle states. |
| `repository/OrderRepository.java` | Persists orders and locks rows during updates. |
| `repository/OrderItemRepository.java` | Provides item persistence through Spring Data. |
| `dto/OrderRequest.java`, `dto/OrderItemRequest.java` | Validate new order input. |
| `dto/OrderUpdateRequest.java`, `dto/OrderStatusRequest.java` | Define update inputs. |
| `dto/OrderResponse.java` | Returns order and item details. |
| `client/ProductClient.java`, `client/UserClient.java` | Call existing read endpoints and translate failures. |
| `config/ClientConfig.java` | Configures WebClient connection and response timeouts. |
| `exception/GlobalExceptionHandler.java` | Maps errors to HTTP responses. |
| `exception/OrderNotFoundException.java`, `InsufficientStockException.java`, `OrderApiException.java` | Represent order and dependency errors. |

`pom.xml` includes Spring Web, WebFlux for WebClient, Data JPA, Validation, MySQL and test dependencies. `src/main/resources/application.properties` configures the application. `database/order.sql` defines the schema and `database/order-compose.yml` runs MySQL locally.

## API

| Method | Path | Success |
| --- | --- | --- |
| POST | `/api/orders` | 201 |
| GET | `/api/orders` | 200 |
| GET | `/api/orders/{id}` | 200 |
| GET | `/api/orders/user/{userId}` | 200 |
| PUT | `/api/orders/{id}` | 200 |
| PATCH | `/api/orders/{id}/status` | 200 |
| DELETE | `/api/orders/{id}` | 200 |

Example POST body using existing IDs

```json
{"userId":1,"items":[{"productId":1,"quantity":2}]}
```

Example response

```json
{
  "id": 1,
  "userId": 1,
  "totalAmount": 39.98,
  "orderStatus": "PLACED",
  "createdAt": "2026-01-01T12:00:00Z",
  "updatedAt": "2026-01-01T12:00:00Z",
  "items": [
    {"id":1,"productId":1,"productName":"Desk lamp","quantity":2,"unitPrice":19.99,"subtotal":39.98}
  ]
}
```

PUT accepts `{"items":[{"productId":1,"quantity":1}]}` while the order is PLACED. Prices are fetched again from Product Service. PATCH accepts `{"status":"CONFIRMED"}`. Normal transitions are PLACED → CONFIRMED → PROCESSING → SHIPPED → DELIVERED. DELETE marks a PLACED, CONFIRMED or PROCESSING order CANCELLED and returns its details. Cancelled orders remain in the database.

Invalid input returns 400, missing users, products or orders return 404, insufficient stock or invalid transitions return 409, and unavailable dependencies return 503. An error includes a timestamp, status, message and field errors.

## Communication and stock

WebClient calls `GET /api/users/{id}` and `GET /api/products/{id}`. The servlet service waits for each result with a bounded timeout. Product prices and names come from Product Service. Order creation and editing are transactional in orderdb, so failed lookups do not save partial orders.

Product Service exposes a full product PUT, with no atomic reservation or decrement operation. This phase checks the current quantity but does not reduce or reserve stock. Concurrent orders can therefore pass the same availability check. A safe stock reservation workflow requires a separately agreed Product Service API and failure compensation. No changes were made to the existing services.

## Postman

Import `backend/postman/order-service.json`. Set `userId` to an existing customer and `productId` to an existing product with at least two units and fewer than 1,000,000 units. Run the collection in order. The create request saves `orderId` for subsequent requests. The test leaves a cancelled order in orderdb.

The collection covers successful placement, missing users and products, insufficient stock, invalid quantity, empty items, listing, lookup, editing, confirmation and cancellation. The large missing IDs are assumed unused.

Run automated tests with `mvn test` from `backend/order-service`. They use H2 and mocked service clients. Live Postman requests exercise MySQL and the existing HTTP services.

## Troubleshooting

- For a database startup failure, inspect `docker compose -f database/order-compose.yml logs` with the order environment variables loaded.
- If an existing volume rejects a password, use the credentials from its first initialization.
- For 503, check the corresponding service on port 8081 or 8082 and the configured URL.
- For 409, check product quantity or the current order status.
- To stop MySQL without removing data, run `docker compose -f database/order-compose.yml stop` with the order environment variables loaded.

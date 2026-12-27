# Phase 4 — Payment Service

This independent Spring Boot service simulates payments and refunds. It never collects card numbers, PINs or banking credentials and never moves money.

## Setup and execution

Install Java 21, Maven and Docker Desktop. From the repository root run

```powershell
.\start-all.ps1
```

Press Ctrl+C in the owning terminal to stop the backend, or run `.\start-all.ps1 -Stop` from another terminal. Logs are in `logs/<run>/`.
The application validates the schema at startup. `src/main/resources/application.properties` contains the defaults. Optional settings include `ORDER_SERVICE_URL`, `SERVICE_TIMEOUT_MS`, `PAYMENT_SHOW_SQL` and `PAYMENT_SIMULATION_OUTCOME`.

## Structure

Java files are under `backend/payment-service/src/main/java/com/ecommerce/paymentservice/`.

| Class or folder | Purpose |
| --- | --- |
| `PaymentServiceApplication` | Starts Spring Boot. |
| `controller/PaymentController` | Exposes payment and refund endpoints. |
| `service/PaymentService` | Verifies orders, records simulated results and handles refunds. |
| `entity/Payment` | Maps the payment record and its lifecycle. |
| `entity/PaymentMethod`, `PaymentStatus`, `SimulationOutcome` | Define the supported values. |
| `repository/PaymentRepository` | Persists payments and locks rows for refunds. |
| `dto/PaymentRequest`, `PaymentResponse`, `RefundResponse` | Define API payloads. |
| `client/OrderClient` | Reads order details from Order Service. |
| `config/ClientConfig` | Configures WebClient timeouts. |
| `exception/PaymentNotFoundException`, `InvalidPaymentException`, `GlobalExceptionHandler` | Translate errors into HTTP responses. |

`pom.xml` includes Spring Web, WebFlux for WebClient, Data JPA, Validation, MySQL and test dependencies. `database/payment.sql` defines the tables and constraints. `database/payment-compose.yml` runs local MySQL.

## Payment flow

WebClient calls `GET /api/orders/{id}` on Order Service. The service uses its `id`, `userId`, `totalAmount` and `orderStatus` fields. Only PLACED and CONFIRMED orders are eligible. The client cannot supply an amount. Unknown request fields are rejected.

The payment is inserted as PENDING, then changed to SUCCESS or FAILED within the same database transaction. A successful payment gets a generated transaction ID. The default outcome is SUCCESS. Set `PAYMENT_SIMULATION_OUTCOME=FAILED` before startup to change the default, or send the optional `simulationOutcome` field for an individual test.

The unique `order_id` constraint permits one payment record per order, including failed or refunded payments. A duplicate request returns 409. Concurrent inserts are resolved by the database constraint. Refunds lock the payment row and only allow SUCCESS to become REFUNDED. A second refund returns 409.

Order status is checked at lookup time. This phase does not update Order Service or coordinate a distributed transaction with it. An order can change after the lookup. Retrying failed or refunded payments requires a different attempt model.

## API examples

| Method | Path | Success |
| --- | --- | --- |
| POST | `/api/payments` | 201 |
| GET | `/api/payments` | 200 |
| GET | `/api/payments/{id}` | 200 |
| GET | `/api/payments/order/{orderId}` | 200 |
| GET | `/api/payments/{id}/status` | 200 |
| POST | `/api/payments/{id}/refund` | 200 |

Create a new order in Order Service, then send

```json
{"orderId":1,"paymentMethod":"UPI"}
```

Example response, with generated values abbreviated

```json
{
  "id": 1,
  "paymentReference": "PAY-generated-uuid",
  "orderId": 1,
  "userId": 1,
  "amount": 39.98,
  "paymentMethod": "UPI",
  "paymentStatus": "SUCCESS",
  "transactionId": "TXN-generated-uuid",
  "failureReason": null,
  "refundReference": null,
  "refundedAt": null,
  "createdAt": "2026-01-01T12:00:00Z",
  "updatedAt": "2026-01-01T12:00:00Z"
}
```

To simulate failure, use a fresh order

```json
{"orderId":2,"paymentMethod":"CREDIT_CARD","simulationOutcome":"FAILED"}
```

A failed simulation returns 201 with a stored FAILED record and a failure reason. Invalid input returns 400, missing orders or payments return 404, ineligible orders and duplicate operations return 409, and an unavailable Order Service returns 503.

## Postman

Import `backend/postman/payment-service.json`. Set `userId` and `productId` to an existing customer and an in-stock product. Run the collection in order. It creates test orders and simulated payments, then refunds one payment. These records remain in the local databases.

The collection covers all payment methods, failed simulation, missing and cancelled orders, duplicate payments, invalid input, all read endpoints and refund rules.

For the unavailable dependency test, open a separate PowerShell terminal with the payment database environment variables already set and run

```powershell
$env:SERVER_PORT = "8085"
$env:ORDER_SERVICE_URL = "http://127.0.0.1:1"
Set-Location backend/payment-service
mvn spring-boot:run
```

Import `backend/postman/payment-order-unavailable.json` and run it. It expects 503 from the temporary instance. Stop that instance with Ctrl+C and close the terminal. The main instance on 8084 remains running.

## Tests and troubleshooting

Run `mvn test` from `backend/payment-service` for automated H2 tests, including concurrent duplicate requests. Live MySQL concurrency is also enforced by the unique constraint and refund row lock.

For startup errors, check `docker compose -f database/payment-compose.yml logs` with the payment environment variables set. A reused volume retains its original database credentials.

For 503, check Order Service on port 8083 and the configured URL. For 409, inspect the order status and any existing payment. To stop only MySQL while retaining its volume, run `docker compose -f database/payment-compose.yml stop` with the payment environment variables set.

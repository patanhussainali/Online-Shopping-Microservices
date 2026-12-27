# Online Shopping Microservices Application

A full-stack e-commerce application built using **Java 21, Spring Boot Microservices, MySQL, Docker, React, and Vite**.

The project consists of six independent Spring Boot services, four MySQL databases, an API Gateway, Eureka Service Discovery, and a React-based shopping frontend.



## 1. Main Components

| Component | Responsibility |
|---|---|
| Discovery Server | Registers and discovers microservices |
| API Gateway | Provides a single entry point for backend APIs |
| User Service | Manages customer registration and profiles |
| Product Service | Manages products, prices, and stock |
| Order Service | Handles customer orders |
| Payment Service | Processes simulated payments |
| MySQL | Stores service-specific data |
| React Frontend | Provides the shopping interface |

## 2. Technologies Used

| Technology | Purpose |
|---|---|
| Java 21 | Backend development |
| Spring Boot | Microservice development |
| Spring Cloud | Service discovery and API routing |
| Eureka | Service registration and discovery |
| Spring Cloud Gateway | Centralized API access |
| MySQL 8 | Database management |
| Maven | Backend build management |
| Docker Compose | Database container management |
| React.js | Frontend development |
| Vite | Frontend development server |
| Axios | Backend API communication |
| Postman | API testing |

## 3. Prerequisites

Install the following software before running the application:

- Java Development Kit (JDK) 21
- Apache Maven
- Docker Desktop with Docker Compose
- Node.js and npm
- Visual Studio Code
- Postman (for API testing)

Run PowerShell commands using the VS Code terminal or Windows PowerShell.

## 4. Environment Configuration

The project uses a root-level `.env` file for local database configuration and other required environment variables.

For a new setup:

1. Copy `.env.example`.
2. Rename the copy to `.env`.
3. Enter the required local database settings.
4. Save the file in the `kingmix` root directory.

**Important:**
- Keep `.env` private.
- Never upload database passwords or other credentials to GitHub.
- Existing terminal environment variables take precedence over values in `.env`.
- The User Service database connection must use port **3308**, matching its Docker Compose host-port mapping.

Existing MySQL volumes retain their initialized database credentials and data.

## 5. Backend Architecture and Ports

The application contains six Spring Boot services and four separate MySQL databases.

### Microservices

| Service | Port | Description |
|---|---:|---|
| Discovery Server | 8761 | Service registration and discovery |
| API Gateway | 8080 | Central API entry point |
| User Service | 8082 | Customer management |
| Product Service | 8081 | Product and inventory management |
| Order Service | 8083 | Order management |
| Payment Service | 8084 | Simulated payment processing |

### MySQL Database Ports

| Database | Host Port |
|---|---:|
| Product Database | 3307 |
| User Database | 3308 |
| Order Database | 3309 |
| Payment Database | 3310 |

Each microservice maintains its own database to ensure service independence.

## 6. Start the Backend

### Step 1: Start Docker Desktop

Make sure Docker Desktop is running before starting the backend.

### Step 2: Open the Project Root

Open the `kingmix` directory in VS Code and open a PowerShell terminal.

### Step 3: Run the Startup Script

Execute:

```powershell
.\start-all.ps1
```

The script automatically:

1. Starts the required MySQL database containers.
2. Starts the Discovery Server.
3. Starts the User Service.
4. Starts the Product Service.
5. Starts the Order Service.
6. Starts the Payment Service.
7. Starts the API Gateway.
8. Waits for service health checks.
9. Verifies that all five Eureka clients register successfully.

Services run in the background of the owning terminal without opening separate service windows.

### Startup Configuration

You can adjust the startup timeouts using:

```powershell
.\start-all.ps1 -StartupTimeoutSeconds 180 -DatabaseTimeoutSeconds 120
```

The startup script also checks for occupied ports. If an unrelated process is using a required port, startup stops without terminating that process.

### Service Access URLs

| Component | URL |
|---|---|
| Eureka Dashboard | http://localhost:8761 |
| API Gateway | http://localhost:8080 |
| Frontend | http://localhost:5173 |

## 7. Stop the Backend

There are two ways to stop the backend services.

### Option 1: Stop from the Original Terminal

Press:

```text
Ctrl + C
```

in the terminal that started the application.

### Option 2: Stop from Another Terminal

Run:

```powershell
.\start-all.ps1 -Stop
```

The script stops only the services started by its owning launcher.

**Database safety:**
- Docker containers are not stopped.
- MySQL data is preserved.
- Docker volumes are not deleted.
- Unrelated Java and Maven processes are not terminated.

## 8. Start the Frontend

Open a second terminal in VS Code.

### Step 1: Navigate to the Frontend

```powershell
cd frontend
```

### Step 2: Install Dependencies

```powershell
npm install
```

### Step 3: Start the Development Server

```powershell
npm run dev
```

### Step 4: Open the Application

Visit:

http://localhost:5173

### Frontend API Configuration

The frontend communicates with the backend through the API Gateway.

Default API URL:

```text
http://localhost:8080
```

The frontend reads `VITE_API_BASE_URL` from `frontend/.env` and defaults to the Gateway URL if no value is configured.

### Build the Frontend

To create a production build:

```powershell
npm run build
```

For additional frontend setup and testing instructions, see [Frontend README](frontend/README.md).

## 9. Database Management

The root `docker-compose.yml` manages all four MySQL databases under the `kingmix` Docker Compose project.

### Start Databases

```powershell
docker compose up -d
```

### Check Database Containers

```powershell
docker compose ps
```

### View Database Logs

```powershell
docker compose logs
```

### Important Database Storage Information

The application reuses the following existing Docker volumes:

| Database | Existing Volume |
|---|---|
| Product | `kingmix_product_mysql_data_v2` |
| User | `database_user_mysql_data` |
| Order | `kingmix-order_order_mysql_data` |
| Payment | `kingmix-payment_payment_mysql_data` |

The detached legacy Product and User volumes are also retained.

**Do not delete existing volumes during routine application shutdown.**

Docker Compose initialization scripts execute when a database volume is first created. If an existing database schema needs changes, apply the appropriate SQL script deliberately.

Database initialization scripts are available in the `database/` directory.

## 10. Build and Test Backend Services

Each microservice is an independent Maven project located inside `backend/`.

To build a service:

```powershell
cd backend/product-service
mvn clean package
```

Repeat the command from the corresponding directory for the other services.

### API Testing with Postman

Postman collections are available in:

```text
backend/postman/
```

Import the collections into Postman and use the API Gateway at:

```text
http://localhost:8080
```

Test the following functionalities:

- Customer registration and management.
- Product creation and management.
- Product availability and inventory.
- Order placement and management.
- Simulated payment processing.
- Payment status and refund operations.

The backend services should be running before executing integration tests.

## 11. Service Documentation

For additional configuration and implementation details, refer to the individual service guides:

- [Discovery Server Documentation](backend/discovery-server/README.md)
- [API Gateway Documentation](backend/api-gateway/README.md)
- [Order Service Documentation](backend/order-service/README.md)
- [Payment Service Documentation](backend/payment-service/README.md)
- [Frontend Documentation](frontend/README.md)

## 12. Important Notes

1. Start Docker Desktop before running the backend.
2. Keep the root `.env` file configured correctly.
3. Do not change database ports without updating the corresponding configuration.
4. Start backend services using `start-all.ps1`.
5. Use API Gateway port `8080` for frontend API requests.
6. Keep each microservice connected to its own database.
7. Do not delete existing MySQL Docker volumes.
8. Never commit `.env` or credentials to GitHub.
9. Use Postman to verify backend APIs before testing the complete frontend workflow.

---

## 13. Application Overview

The Online Shopping Microservices Application provides an integrated shopping experience through independently developed backend services.

**Customer Workflow:**

1. Register a customer account.
2. Browse available products.
3. Add products to the shopping cart.
4. Place an order.
5. Complete a simulated payment.
6. View order and payment details.

**Administration Workflow:**

1. Manage products and inventory.
2. View customer information.
3. Manage customer orders.
4. Monitor payment records.
5. Review application information.

The application uses Spring Cloud Eureka for service discovery and Spring Cloud Gateway for centralized API communication.

**Project:** Online Shopping Microservices Application

**Repository:** Kingmix

**Backend:** Java 21 and Spring Boot

**Frontend:** React.js and Vite

**Database:** MySQL

**Deployment Support:** Docker Compose

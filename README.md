# VaultX

A full-stack core banking application built with Spring Boot, SQL Server, and React.

VaultX handles user authentication, account creation, and ACID-compliant money movement (deposits, withdrawals, and peer-to-peer transfers) on the backend, paired with a React + Three.js frontend featuring an interactive 3D metal card and live transaction ledger.

## Features

* **Authentication:** Stateless JWT-based registration and login. Opening an account automatically generates a 16-digit account number.
* **Core Banking Operations:** Deposits, withdrawals, and account-to-account transfers backed by transactional SQL Server queries.
* **Transaction Ledger:** Full history of credits and debits with reference IDs, counterparties, descriptions, and timestamps.
* **Interactive 3D Card:** WebGL-rendered brushed metal card (`@react-three/fiber` + `@react-three/drei`) with pointer-based tilt, 360-degree flip on click, and three finishes (Obsidian, Cobalt, Solar).
* **UI & Theming:** Animated balance counter (`framer-motion`), persistent Light/Dark mode toggle, and theme-reactive ambient lighting.

## Tech Stack

**Backend**

* Java & Spring Boot
* Spring Security (JWT)
* Spring Data JPA
* Microsoft SQL Server

**Frontend**

* React + TypeScript + Vite
* Three.js (`@react-three/fiber`, `@react-three/drei`)
* Framer Motion
* Lucide React

## Project Structure

```text
Vaultx-Core-Banking/
├── backend/     # Spring Boot API, security config, JPA entities, banking services
└── frontend/    # Vite + React + Three.js client
```

## Database Schema

```mermaid
erDiagram
    USERS ||--o{ ACCOUNTS : owns
    ACCOUNTS ||--o{ TRANSACTIONS : "sends (from)"
    ACCOUNTS ||--o{ TRANSACTIONS : "receives (to)"

    USERS {
        bigint id PK
        varchar full_name
        varchar email UK
        varchar password_hash
        datetime2 created_at
    }

    ACCOUNTS {
        bigint id PK
        varchar account_number UK "16-digit"
        bigint user_id FK
        decimal balance "NUMERIC(19,4)"
        varchar status "ACTIVE | FROZEN"
        datetime2 created_at
    }

    TRANSACTIONS {
        bigint id PK
        varchar reference_id UK
        varchar type "DEPOSIT | WITHDRAWAL | TRANSFER"
        varchar from_account FK
        varchar to_account FK
        decimal amount "NUMERIC(19,4)"
        varchar description
        datetime2 timestamp
    }
```

## Running Locally

### Prerequisites

* Java 17+ (or the JDK version configured in `backend/pom.xml`)
* Node.js 18+ and npm
* Microsoft SQL Server instance running locally

### 1. Backend

Configure your SQL Server credentials and JWT secret in `backend/src/main/resources/application.properties`, then start the server:

```bash
cd backend
./mvnw spring-boot:run
```

The API will start on `http://localhost:8080`.

### 2. Frontend

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## Main API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Create a new user and bank account |
| `POST` | `/api/auth/login` | Authenticate and receive a JWT |
| `GET` | `/api/accounts/me` | Fetch current user's account details and balance |
| `GET` | `/api/transactions` | Fetch transaction ledger for the logged-in account |
| `POST` | `/api/transactions/deposit` | Deposit funds |
| `POST` | `/api/transactions/withdraw` | Withdraw funds |
| `POST` | `/api/transactions/transfer` | Transfer funds to another 16-digit account number |

## Notes

* If you're running on WSL2 and `npm install` stalls on registry lookups, force IPv4 with:
  ```bash
  NODE_OPTIONS="--dns-result-order=ipv4first" npm install
  ```
* Remember to keep `application.properties` credentials out of public commits or load them via environment variables.
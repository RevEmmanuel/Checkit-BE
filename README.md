# Microservice-Based Wallet System

A backend wallet system built with **NestJS**, **gRPC**, **Prisma ORM**, and **PostgreSQL** in a monorepo architecture.

## Architecture

```
Checkit-BE/
├── apps/
│   ├── api-gateway/        # HTTP REST API → gRPC gateway (port 3000)
│   ├── user-service/       # User management gRPC service (port 50051)
│   └── wallet-service/     # Wallet management gRPC service (port 50052)
├── packages/
│   ├── proto/              # Shared gRPC proto definitions
│   └── prisma/             # Shared Prisma schema and client
├── docker-compose.yml      # PostgreSQL database
└── README.md
```

### Service Communication

```
Client (HTTP) → API Gateway → gRPC → User Service
                             → gRPC → Wallet Service → gRPC → User Service (verification)
```

- **API Gateway**: Exposes REST endpoints and proxies to gRPC services
- **User Service**: Manages user CRUD operations
- **Wallet Service**: Manages wallet operations; verifies user existence via gRPC call to User Service before creating a wallet

## Tech Stack

- **Runtime**: Node.js + TypeScript
- **Framework**: NestJS
- **Communication**: gRPC (via `@nestjs/microservices`)
- **ORM**: Prisma
- **Database**: PostgreSQL
- **Validation**: class-validator
- **Logging**: nestjs-pino (structured logging)

## Prerequisites

- Node.js >= 18
- Docker & Docker Compose (for PostgreSQL)
- npm >= 9

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/RevEmmanuel/Checkit-BE.git
cd Checkit-BE
```

### 2. Install dependencies

```bash
npm install
```

### 3. Set up environment variables

```bash
cp .env.example .env
```

The default `.env` values work with the Docker Compose PostgreSQL setup:

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/wallet_system?schema=public"
USER_SERVICE_URL="localhost:50051"
WALLET_SERVICE_URL="localhost:50052"
```

### 4. Start PostgreSQL

```bash
docker-compose up -d
```

### 5. Run Prisma migrations

```bash
npm run db:migrate
npm run db:generate
```

> **Why not `npx prisma migrate dev` directly?**
> In this monorepo, the Prisma schema lives at `packages/prisma/schema.prisma` rather than the default `prisma/schema.prisma`. Running the bare `npx` commands from the project root would fail because Prisma can't locate the schema. The `npm run db:migrate` and `npm run db:generate` scripts pass the correct `--schema` flag automatically, so they work from anywhere in the repo.

### 6. Start the services

Open three terminal windows:

```bash
# Terminal 1 - User Service
npm run start:user

# Terminal 2 - Wallet Service
npm run start:wallet

# Terminal 3 - API Gateway
npm run start:gateway
```

## API Endpoints

### Users

| Method | Endpoint       | Description                              |
|--------|----------------|------------------------------------------|
| POST   | `/users`       | Create a user (wallet created automatically) |
| GET    | `/users/:id`   | Get user by ID                           |

### Wallets

| Method | Endpoint                  | Description                                      |
|--------|---------------------------|--------------------------------------------------|
| POST   | `/wallets`                | Create a wallet for a user (idempotent recovery) |
| GET    | `/wallets/:userId`        | Get wallet                                       |
| POST   | `/wallets/:userId/credit` | Credit wallet                                    |
| POST   | `/wallets/:userId/debit`  | Debit wallet                                     |

## Example Requests (curl)

### 1. Create a User

A wallet is automatically created for the user.

```bash
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "name": "John Doe"
  }'
```

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "john@example.com",
  "name": "John Doe",
  "createdAt": "2026-04-06T12:00:00.000Z",
  "wallet": {
    "id": "660e8400-e29b-41d4-a716-446655440001",
    "userId": "550e8400-e29b-41d4-a716-446655440000",
    "balance": 0,
    "createdAt": "2026-04-06T12:00:00.000Z"
  }
}
```

### 2. Get User by ID

```bash
curl http://localhost:3000/users/<user-id>
```

### 3. Credit Wallet

```bash
curl -X POST http://localhost:3000/wallets/<user-id>/credit \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 100.00
  }'
```

**Response:**
```json
{
  "id": "660e8400-e29b-41d4-a716-446655440001",
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "balance": 100,
  "createdAt": "2026-04-06T12:00:00.000Z"
}
```

### 4. Debit Wallet

```bash
curl -X POST http://localhost:3000/wallets/<user-id>/debit \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 25.50
  }'
```

**Response:**
```json
{
  "id": "660e8400-e29b-41d4-a716-446655440001",
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "balance": 74.5,
  "createdAt": "2026-04-06T12:00:00.000Z"
}
```

### 5. Get Wallet

```bash
curl http://localhost:3000/wallets/<user-id>
```

## Error Handling

The system handles the following error cases:

- **User not found**: Returns `404` when fetching a non-existent user
- **Duplicate email**: Returns `409` when creating a user with an existing email
- **Wallet not found**: Returns `404` when operating on a non-existent wallet
- **Insufficient balance**: Returns `400` when debiting more than the available balance
- **Invalid amount**: Returns `400` for non-positive credit/debit amounts
- **Invalid UUID**: Returns `400` when a path parameter is not a valid UUID
- **User verification**: Wallet Service verifies user existence via gRPC before creating a wallet

### Wallet creation failure during user registration

When `POST /users` is called, the API Gateway first creates the user, then immediately creates the wallet. These are two separate gRPC calls — if the wallet creation step fails (e.g. due to a transient network error between services), the user record will have been persisted but no wallet will exist for them.

**Recovery**: `POST /wallets` accepts a `{ "userId": "<id>" }` body and is idempotent — it will create the wallet if one does not yet exist, or silently return the existing wallet if it does. This endpoint can be called to recover a user that was created without a wallet.

**Production note**: In a production system this would be handled with a distributed transaction pattern (e.g. the Saga pattern or a transactional outbox), ensuring the two operations are treated as a single atomic unit across service boundaries.

## Database Schema

### User
| Field     | Type     | Constraints        |
|-----------|----------|--------------------|
| id        | UUID     | Primary Key        |
| email     | String   | Unique             |
| name      | String   |                    |
| createdAt | DateTime | Default: now()     |

### Wallet
| Field     | Type     | Constraints            |
|-----------|----------|------------------------|
| id        | UUID     | Primary Key            |
| userId    | String   | Unique, FK → User.id   |
| balance   | Float    | Default: 0             |
| createdAt | DateTime | Default: now()         |

## Bonus Features Implemented

- **Prisma Transactions**: Used `$transaction` for atomic debit operations to prevent race conditions
- **Validation**: `class-validator` with DTOs for input validation
- **Error Handling**: Comprehensive gRPC error codes for all edge cases
- **Structured Logging**: `nestjs-pino` for production-ready structured logging

## gRPC Proto Definitions

Proto files are located in `packages/proto/`:

- `user.proto` — Defines `UserService` with `CreateUser` and `GetUserById` RPCs
- `wallet.proto` — Defines `WalletService` with `CreateWallet`, `GetWallet`, `CreditWallet`, and `DebitWallet` RPCs

# Crypto Payment Gateway (Bitcoin Testnet)

A full-stack demo payment gateway for Bitcoin Testnet featuring:
- Node.js/Express backend with PostgreSQL
- Local transaction signing via bitcoinjs-lib + ECPair/tiny-secp256k1
- BlockCypher integration for tx skeleton and broadcasting
- Socket.IO for real-time payment updates
- React frontend for creating payments, status checks, and live events

## Architecture
- Backend: `backend/` (Express, Socket.IO, PostgreSQL, cron monitor)
- Frontend: `frontend/` (React, Axios, Socket.IO client)
- Database tables: `payment_requests`, `demo_clients`

## Prerequisites
- Node.js 18+
- PostgreSQL 13+
- BlockCypher account and token for Bitcoin Testnet

## Environment Variables

Create a `.env` in `backend/` with:
```
PORT=3001
FRONTEND_URL=http://localhost:3000
DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/crypto_payments
BLOCKCYPHER_TOKEN=your_blockcypher_token
WALLET_ADDRESS=your_testnet_receiving_address
NODE_ENV=development
```

Create a `.env` in `frontend/` with:
```
REACT_APP_API_URL=http://localhost:3001/api
REACT_APP_SOCKET_URL=http://localhost:3001
REACT_APP_WALLET_ADDRESS=your_testnet_receiving_address
```

Notes:
- `WALLET_ADDRESS`/`REACT_APP_WALLET_ADDRESS` should be a valid Bitcoin Testnet address you control.
- `BLOCKCYPHER_TOKEN` must be enabled for Bitcoin Testnet.

## Install & Run

Backend:
```
cd backend
npm install
# Initialize DB schema and seed demo clients
npm run init-db
# Start API + Socket.IO
npm run dev
```

Frontend:
```
cd frontend
npm install
npm start
```

Visit: https://crypto-payment-gateway-qmp85mka6-ketan-saresas-projects.vercel.app

## Database
- Connection: `DATABASE_URL`
- Tables created by `backend/scripts/initDb.js`:
  - `payment_requests`: records each payment request, tx hash, status, timestamps
  - `demo_clients`: seeded test clients with wallets (demo only)
- Requires `gen_random_uuid()`. If needed: `CREATE EXTENSION IF NOT EXISTS pgcrypto;`

## Core Flow
1. Create payment (select client + amount) in the frontend
2. Backend:
   - Loads client from `demo_clients`
   - Checks client on-chain balance (BlockCypher)
   - Requests tx skeleton, signs locally, broadcasts via BlockCypher
   - Stores `payment_requests` row with `pending` status
3. Monitor:
   - Every 30s: if confirmations ≥ 1 → mark `paid` and emit realtime update
   - Every minute: expire old pending payments

## API Endpoints
Base URL: `[Crypto Payment Gateway](https://crypto-payment-gateway-qmp85mka6-ketan-saresas-projects.vercel.app/)`

- GET `/health` → service status
- POST `/payment-request` → create a payment
  - Body: `{ clientId: string, amount: number }`
  - Returns: created `payment_requests` row
- GET `/payment-request/:paymentId` → fetch a payment status
- GET `/demo-clients` → list seeded demo clients
- GET `/payments?limit=50` → recent payments
- GET `/payments/pending` → pending, unexpired payments
- GET `/client/:clientId/balance` → on-chain balance for a client wallet

## Realtime Events (Socket.IO)
- Connect to `REACT_APP_SOCKET_URL` (default `http://localhost:3001`)
- Join/leave a payment room: `join_payment` / `leave_payment` (send `paymentId`)
- Server emits `payment_update` with:
  - `type: 'payment_confirmed' | 'payment_expired' | 'payment_failed'`
  - `payment: PaymentRequest`
  - Optional `transaction: { txHash, confirmations, amount }`

Note: Emits are currently global; rooms are available for scoping.

## Local Signing Details
- Network: `bitcoin.networks.testnet`
- Keys: ECPair/tiny-secp256k1
- Sign each `tosign` from BlockCypher locally
- Encode signature to DER and remove SIGHASH byte before submitting
- Send compressed public key as hex

## Troubleshooting
- Broadcast errors (signatures/pubkeys):
  - Signatures must be DER hex without trailing SIGHASH byte
  - Pubkeys must be compressed hex (no commas/whitespace)
- Empty `tosign`: check UTXOs and skeleton creation response
- `gen_random_uuid()` missing: enable pgcrypto
- CORS/WebSocket: check `FRONTEND_URL` and frontend `.env`
- Insufficient balance: fund demo client testnet address

## Scripts
Backend (`backend/package.json`):
- `start`: start server
- `dev`: nodemon dev server
- `init-db`: create tables and seed demo clients

Frontend (`frontend/package.json`):
- `start`: React dev server
- `build`: production build

## Security Notice
- Demo only. Private keys/WIFs for demo clients are stored in DB for demonstration.
- Do not use on mainnet or with real funds.

## License
MIT

# Haribum Backend

Shared photo album API with real-time synchronization.

## Stack

- TypeScript
- Express
- PostgreSQL
- Socket.io
- JWT
- Google / Apple OAuth

## Setup

1. Copy `.env.example` to `.env` and set the PostgreSQL credentials and Google and Apple client IDs.
2. Set `JWT_SECRET` to a random secret with at least 32 characters in production.
3. Install dependencies: `npm install`
4. Run migrations: `npm run migrate`
5. Start development server: `npm run dev`

Authentication accepts Google and Apple ID tokens through `POST /api/auth/login`.
The backend verifies provider signatures and claims before creating or retrieving
an account. Usernames are optional after first login and must be globally unique.

## API

See `openapi.yml` for the full specification.

## Structure

```
src/
  config/
  controllers/
  database/
  middlewares/
  models/
  routes/
  services/
  types/
  utils/
  app.ts
  server.ts
```

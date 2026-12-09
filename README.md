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

1. Copy environment variables (ask the team for the local `.env` template).
2. Install dependencies: `npm install`
3. Run migrations: `npm run migrate`
4. Start development server: `npm run dev`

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

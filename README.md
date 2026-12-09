# Haribum Backend

TypeScript REST API for shared photo and video albums. It uses Express, PostgreSQL, JWT access tokens, verified Google and Apple identity tokens, and server-sent events.

## Requirements

- Node.js 20 or newer
- PostgreSQL 14 or newer
- Google OAuth client ID and Apple service ID configured for the application

## Local setup

1. Copy `.env.example` to `.env` and set `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_TOKEN` (at least 32 characters), `DB_HOST` and `DB_PORT` default to `localhost` and `5432`. `GOOGLE_CLIENT_ID` and `APPLE_CLIENT_ID` are optional: the server starts without them and `POST /auth/google` or `POST /auth/apple` answers `503` until the matching ID is set.
2. Install dependencies with `npm install`.
3. Create the database named in `DB_NAME` and run `npm run migrate`.
4. Start the API with `npm run dev`. The default address is `http://localhost:3000`.

The `.env` file is ignored by Git. `GET /healthz` provides a liveness response.

## Keep-alive

Free hosting plans put idle services to sleep. When `KEEP_ALIVE_URL` (or the `RENDER_EXTERNAL_URL` variable that Render sets automatically) is defined, the server requests its own `GET /healthz` every 14 minutes. Without either variable the ping is disabled, so local development is not affected. A service that is already asleep cannot wake itself; the ping only prevents it from falling asleep.

## Authentication

Send a provider ID token to `POST /auth/google` or `POST /auth/apple` as `{ "id_token": "..." }`. The API validates the signature, issuer, and configured audience with the identity provider before creating or locating a user. It returns a short-lived API JWT. Send it on protected requests as `Authorization: Bearer <access_token>`. The provider subject is persisted; client-supplied identity data is not trusted. Accounts are keyed by provider subject, so using a different provider creates a separate account even if the email matches; cross-provider account linking is not included.

Every user is assigned a globally unique provisional username and can set a public username with `PUT /auth/username`. Usernames are 3-30 letters, digits, or underscores. `PUT /auth/preferences` stores light, dark, system, or custom theme preferences for the user's account.

## Albums and invitations

Create an album with at least one existing username in `member_usernames`; that creates pending invitations. One initial invitee makes a friends album, while two or more create a group. Accepting invitations updates the active membership; an album becomes a group when it grows beyond two accepted members. Every member has the same ability to rename and invite users.

The `GET /invitations` endpoint lists invitations for the signed-in user. Accept or decline them with the matching `/invitations/{invitation_id}/accept` or `/decline` endpoint.

## Media and events

Upload one multipart field named `file` to `POST /albums/{album_id}/media`. JPEG, PNG, GIF, WebP, MP4, QuickTime, and WebM files are accepted up to `MAX_MEDIA_SIZE_BYTES` (50 MiB by default); uploads are checked against their declared file signature. Media is stored locally under `MEDIA_LOCAL_PATH` by the local storage adapter, and authenticated downloads are served through the API. Select the storage provider with `MEDIA_STORAGE`; `local` is included, and the adapter interface allows another provider to be added without changing album controllers.

Only the member who uploaded a media item can remove it with `DELETE /albums/{album_id}/media/{media_id}`; other members receive `403`. Deleting publishes a `media.deleted` event.

Subscribe to `GET /albums/{album_id}/events` for real-time updates. The API uses PostgreSQL `LISTEN/NOTIFY`, so connected API instances receive album events. Events are not replayed after reconnect; clients should refresh the album and its media after a dropped stream.

## API contract and errors

`openapi.yml` documents the request and response schemas, authorization, validation, and error responses. Validation failures return `400`; invalid authentication returns `401`; missing resources return `404`; duplicate usernames, already-member invites, or resolved invitations return `409`; unsupported upload types return `415`; and oversized uploads return `413`.

## Checks

Run `npm run build` and `npm test` to compile the API and execute focused unit tests.

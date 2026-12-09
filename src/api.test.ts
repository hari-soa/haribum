import assert from 'node:assert/strict';
import test from 'node:test';
import jwt from 'jsonwebtoken';

test('public auth routes and protected API paths follow the shared contract', async () => {
  process.env.DB_NAME = 'haribum';
  process.env.DB_USER = 'postgres';
  process.env.DB_PASSWORD = 'password';
  process.env.JWT_TOKEN = 'unit-test-secret-that-is-long-enough-123456';
  process.env.GOOGLE_CLIENT_ID = 'google-client-id-for-tests';
  process.env.APPLE_CLIENT_ID = 'apple-client-id-for-tests';

  const { default: app } = await import('./app');
  const server = app.listen(0);
  try {
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const health = await fetch(`${baseUrl}/healthz`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok' });

    const signIn = await fetch(`${baseUrl}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(signIn.status, 400);
    const signInBody = await signIn.json() as { error: { code: string } };
    assert.equal(signInBody.error.code, 'invalid_request');

    const profile = await fetch(`${baseUrl}/auth/me`);
    assert.equal(profile.status, 401);
    const profileBody = await profile.json() as { error: { code: string } };
    assert.equal(profileBody.error.code, 'unauthorized');

    const badToken = await fetch(`${baseUrl}/auth/me`, { headers: { Authorization: 'Bearer nope' } });
    assert.equal(badToken.status, 401);
    const badTokenBody = await badToken.json() as { error: { code: string } };
    assert.equal(badTokenBody.error.code, 'invalid_token');

    const albums = await fetch(`${baseUrl}/albums`);
    assert.equal(albums.status, 401);

    const accessToken = jwt.sign(
      { userId: '00000000-0000-4000-8000-000000000001', email: null },
      process.env.JWT_TOKEN
    );
    const invalidAlbum = await fetch(`${baseUrl}/albums/not-a-uuid`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(invalidAlbum.status, 400);
    const invalidAlbumBody = await invalidAlbum.json() as { error: { code: string } };
    assert.equal(invalidAlbumBody.error.code, 'invalid_identifier');

    const invalidMediaDelete = await fetch(`${baseUrl}/albums/${'0'.repeat(8)}-0000-4000-8000-000000000001/media/not-a-uuid`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(invalidMediaDelete.status, 400);

    const anonymousMediaDelete = await fetch(`${baseUrl}/albums/00000000-0000-4000-8000-000000000001/media/00000000-0000-4000-8000-000000000002`, {
      method: 'DELETE',
    });
    assert.equal(anonymousMediaDelete.status, 401);

    const invalidInvitation = await fetch(`${baseUrl}/invitations/not-a-uuid/accept`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(invalidInvitation.status, 400);

    const invalidUsername = await fetch(`${baseUrl}/auth/username`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ username: 'not valid' }),
    });
    assert.equal(invalidUsername.status, 400);

    const malformedJson = await fetch(`${baseUrl}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    });
    assert.equal(malformedJson.status, 400);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});

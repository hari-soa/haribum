import assert from 'node:assert/strict';
import test from 'node:test';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { ProviderTokenError, verifyAppleToken } from './auth_service';

const createAppleToken = async (audience: string) => {
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const jwk = await exportJWK(publicKey);
  jwk.alg = 'RS256';
  jwk.kid = 'apple-test-key';
  jwk.use = 'sig';
  const jwks = createLocalJWKSet({ keys: [jwk] });
  const token = await new SignJWT({
    email: 'person@example.com',
    email_verified: true,
  })
    .setProtectedHeader({ alg: 'RS256', kid: 'apple-test-key' })
    .setIssuer('https://appleid.apple.com')
    .setAudience(audience)
    .setSubject('apple-user-123')
    .setExpirationTime('5m')
    .sign(privateKey);
  return { token, jwks };
};

test('Apple ID tokens must have a valid signature and expected issuer and audience', async () => {
  const { token, jwks } = await createAppleToken('haribum-client');
  assert.deepEqual(await verifyAppleToken(token, jwks, 'haribum-client'), {
    email: 'person@example.com',
    providerId: 'apple-user-123',
  });
  const differentKeySet = await createAppleToken('haribum-client');
  await assert.rejects(
    verifyAppleToken(token, differentKeySet.jwks, 'haribum-client'),
    ProviderTokenError
  );
  await assert.rejects(
    verifyAppleToken(token, jwks, 'another-client'),
    ProviderTokenError
  );
});

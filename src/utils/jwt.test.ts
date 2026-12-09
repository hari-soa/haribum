import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import test from 'node:test';
import config from '../config';
import { verifyToken } from './jwt';

test('JWT verification accepts a valid identity payload', () => {
  const token = jwt.sign({ userId: 'user-id', email: null }, config.jwtSecret);
  assert.deepEqual(verifyToken(token), { userId: 'user-id', email: null });
});

test('JWT verification rejects signed payloads without a user identity', () => {
  const token = jwt.sign({ email: 'person@example.com' }, config.jwtSecret);
  assert.throws(() => verifyToken(token), /Invalid JWT payload/);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { usernameIsValid } from './username_rules';

test('username validation accepts only 3-30 letters, digits, or underscores', () => {
  assert.equal(usernameIsValid('photo_friend_7'), true);
  assert.equal(usernameIsValid('ABC123'), true);
  assert.equal(usernameIsValid('ab'), false);
  assert.equal(usernameIsValid('a'.repeat(31)), false);
  assert.equal(usernameIsValid('contains-space'), false);
  assert.equal(usernameIsValid('has.dot'), false);
});

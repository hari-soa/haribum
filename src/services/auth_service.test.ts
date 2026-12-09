import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { albumTypeForMemberCount } from './album_rules';
import {
  contentMatchesType,
  createLocalMediaStorage,
  createMediaStorage,
  mediaTypeForContentType,
  originalNameForStorage,
} from './media_storage';
import { usernameIsValid } from './username_rules';

test("username validation accepts public username format only", () => {
  assert.equal(usernameIsValid('photo_friend_7'), true);
  assert.equal(usernameIsValid('ab'), false);
  assert.equal(usernameIsValid('UpperCase'), true);
  assert.equal(usernameIsValid('a'.repeat(30)), true);
  assert.equal(usernameIsValid('a'.repeat(31)), false);
  assert.equal(usernameIsValid('contains-space'), false);
});

test("album type follows the active member count", () => {
  assert.equal(albumTypeForMemberCount(2), 'friends');
  assert.equal(albumTypeForMemberCount(3), 'group');
  assert.throws(() => albumTypeForMemberCount(1));
});

test("media content types are restricted to supported image and video formats", () => {
  assert.equal(mediaTypeForContentType('image/jpeg'), 'image');
  assert.equal(mediaTypeForContentType('video/mp4'), 'video');
  assert.equal(mediaTypeForContentType('application/javascript'), null);
  assert.equal(contentMatchesType(Buffer.from([0xff, 0xd8, 0xff]), 'image/jpeg'), true);
  assert.equal(contentMatchesType(Buffer.from('<script>'), 'image/jpeg'), false);
});

test("original filenames cannot retain path separators or control characters", () => {
  assert.equal(originalNameForStorage('C:\\photos\\image.jpg'), 'C:_photos_image.jpg');
  assert.equal(originalNameForStorage(' \u0000 '), 'upload');
});

test("local media storage writes and reads generated filenames within its root", async (context) => {
  const root = await mkdtemp(join(tmpdir(), 'haribum-media-test-'));
  context.after(() => rm(root, { recursive: true, force: true }));
  const storage = createLocalMediaStorage(root);
  const key = await storage.save(Buffer.from('photo-data'), 'photo.jpg');
  assert.match(key, /^[0-9a-f-]{36}\.jpg$/);
  assert.equal((await storage.read(key)).toString(), 'photo-data');
  await assert.rejects(storage.read('../outside.jpg'));
  await assert.rejects(storage.remove('../outside.jpg'));
  assert.equal((await readFile(join(root, key))).toString(), "photo-data");
  assert.throws(() => createMediaStorage('remote', root), /Unsupported MEDIA_STORAGE provider/);
});

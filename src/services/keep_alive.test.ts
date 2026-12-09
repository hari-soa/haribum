import assert from 'node:assert/strict';
import test from 'node:test';
import { KEEP_ALIVE_INTERVAL_MS, startKeepAlive } from './keep_alive';

test("keep-alive pings every 14 minutes by default", () => {
  assert.equal(KEEP_ALIVE_INTERVAL_MS, 14 * 60 * 1000);
});

test("keep-alive requests the health endpoint until it is stopped", async () => {
  const requested: string[] = [];
  const stop = startKeepAlive('https://haribum.example.com/', 10, async (url) => {
    requested.push(url);
    return { ok: true };
  });
  await new Promise((resolve) => setTimeout(resolve, 55));
  stop();
  const countAtStop = requested.length;
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.ok(countAtStop >= 2);
  assert.equal(requested.length, countAtStop);
  assert.ok(requested.every((url) => url === 'https://haribum.example.com/healthz'));
});

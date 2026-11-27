import test from "node:test";
import assert from "node:assert/strict";
import { MarketClient, retryAfterMs } from "../src/core/api.js";
import { DEFAULT_SETTINGS as settings } from "../src/shared/settings.js";

const response = (status, body, headers = {}) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers,
  });
function fixture(responses, extra = {}) {
  let time = 1000;
  const calls = [],
    sleeps = [];
  const client = new MarketClient({
    now: () => time,
    sleep: async (ms) => {
      sleeps.push(ms);
      time += ms;
    },
    fetcher: async (url, options) => {
      calls.push({ url, options, at: time });
      return responses.shift();
    },
    ...extra,
  });
  return { client, calls, sleeps };
}
test("single global queue serializes calls with at least 600 ms spacing and a dedicated identity", async () => {
  const { client, calls } = fixture(
    Array.from({ length: 4 }, () => response(200, { data: [], error: null })),
  );
  await Promise.all([
    client.request("/v2/items", settings),
    client.request("/v2/orders/recent", settings),
    client.request("/v2/orders/item/test", settings),
    client.request("/v2/items", settings),
  ]);
  assert.equal(calls.length, 4);
  for (let i = 1; i < calls.length; i++)
    assert.ok(calls[i].at - calls[i - 1].at >= 600);
  assert.match(calls[0].options.headers["User-Agent"], /^warframeCBandS\//);
  assert.equal(calls[0].options.method, "GET");
  assert.equal(calls[0].options.redirect, "error");
});
test("Retry-After sets a global cooldown, including for queued requests", async () => {
  const { client, calls } = fixture([
    response(429, {}, { "retry-after": "10" }),
    response(200, { data: [] }),
    response(200, { data: [] }),
  ]);
  await Promise.all([
    client.request("/v2/items", settings),
    client.request("/v2/orders/recent", settings),
  ]);
  assert.ok(calls[1].at - calls[0].at >= 10000);
  assert.ok(calls[2].at - calls[1].at >= 600);
});
test("403 produces a useful error with no automatic challenge bypass or retry", async () => {
  const { client, calls } = fixture([
    response(403, "<html>Just a moment</html>"),
  ]);
  await assert.rejects(
    client.request("/v2/items", settings),
    (e) => e.code === "BLOCKED" && /403/.test(e.message),
  );
  assert.equal(calls.length, 1);
});
test("rejects HTML, invalid envelopes and non-whitelisted endpoints", async () => {
  const { client } = fixture([
    response(200, "<html>challenge</html>"),
    response(200, { data: null, error: { request: ["forbidden"] } }),
    response(200, { data: {} }),
  ]);
  for (let i = 0; i < 3; i++)
    await assert.rejects(client.request("/v2/items", settings));
  await assert.rejects(client.request("/v2/order", settings), /non consentito/);
  await assert.rejects(client.request("/v2/orders/item/../../auth", settings));
});
test("failed requests do not poison the queue", async () => {
  const { client } = fixture([
    response(404, {}),
    response(200, { data: [{ id: "ok" }] }),
  ]);
  await assert.rejects(client.request("/v2/orders/item/missing", settings));
  assert.deepEqual(await client.request("/v2/items", settings), [{ id: "ok" }]);
});
test("network retries are bounded and legacy calls do not claim crossplay context", async () => {
  let count = 0;
  const { client } = fixture([], {
    fetcher: async () => {
      count++;
      throw new Error("offline");
    },
  });
  await assert.rejects(
    client.request("/v2/items", settings),
    (e) => e.code === "NETWORK",
  );
  assert.equal(count, 3);
  const live = fixture([
    response(200, { payload: { statistics_closed: { "90days": [] } } }),
  ]);
  await live.client.request("/v1/items/test/statistics", {
    ...settings,
    crossplay: true,
    legacyHistory: true,
  });
  assert.equal(live.calls[0].options.headers.Crossplay, undefined);
});
test("legacy access is disabled unless the user explicitly opts in", async () => {
  const { client, calls } = fixture([]);
  await assert.rejects(
    client.request("/v1/items/test/statistics", settings),
    (e) => e.code === "LEGACY_DISABLED",
  );
  assert.equal(calls.length, 0);
});
test("parses seconds, HTTP dates and malicious Retry-After values with bounded waits", () => {
  assert.equal(retryAfterMs("4", 0), 4000);
  assert.equal(retryAfterMs("999999", 0), 120000);
  assert.equal(retryAfterMs("Thu, 01 Jan 1970 00:00:10 GMT", 0), 10000);
  assert.equal(retryAfterMs("nonsense", 0), 0);
});

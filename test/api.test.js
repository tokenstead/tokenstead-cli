import test from "node:test";
import assert from "node:assert/strict";
import {
  fetchJson,
  baseUrl,
  CATALOG_PATH,
  modelPricingPath,
} from "../lib/api.js";

test("baseUrl prefers --api, then env, then the production default", () => {
  assert.equal(baseUrl({}), "https://tokenstead.ai");
  assert.equal(baseUrl({ api: "https://staging.example.com" }), "https://staging.example.com");
  const prev = process.env.TOKENSTEAD_API;
  process.env.TOKENSTEAD_API = "https://env.example.com";
  try {
    assert.equal(baseUrl({}), "https://env.example.com");
    assert.equal(baseUrl({ api: "https://flag.example.com" }), "https://flag.example.com");
  } finally {
    if (prev === undefined) delete process.env.TOKENSTEAD_API;
    else process.env.TOKENSTEAD_API = prev;
  }
});

test("path helpers match the Rails routes", () => {
  assert.equal(CATALOG_PATH, "/pricing.json");
  assert.equal(modelPricingPath("glm-5-2"), "/models/glm-5-2/pricing.json");
  assert.equal(modelPricingPath("weird/slug"), "/models/weird%2Fslug/pricing.json");
});

test("fetchJson returns parsed JSON for a 2xx response", async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, opts) => ({
    ok: true,
    status: 200,
    json: async () => ({ hello: "world", gotUrl: url }),
  });
  try {
    const data = await fetchJson("/x.json", { api: "https://h.example.com" });
    assert.equal(data.hello, "world");
    assert.equal(data.gotUrl, "https://h.example.com/x.json");
  } finally {
    globalThis.fetch = orig;
  }
});

test("fetchJson throws on a non-2xx response", async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
  try {
    await assert.rejects(
      () => fetchJson("/missing.json", { api: "https://h.example.com" }),
      /HTTP 404/
    );
  } finally {
    globalThis.fetch = orig;
  }
});

test("fetchJson converts an abort into a readable timeout error", async () => {
  const orig = globalThis.fetch;
  // A fetch that never resolves on its own but honors the abort signal the
  // way real fetch does, so fetchJson's AbortController can fire and convert
  // the abort into a "timed out" error.
  globalThis.fetch = async (url, opts) =>
    new Promise((_, reject) => {
      opts.signal?.addEventListener("abort", () => {
        const e = new Error("aborted");
        e.name = "AbortError";
        reject(e);
      });
    });
  try {
    await assert.rejects(
      () => fetchJson("/slow.json", { api: "https://h.example.com", timeoutMs: 30 }),
      /timed out/
    );
  } finally {
    globalThis.fetch = orig;
  }
});
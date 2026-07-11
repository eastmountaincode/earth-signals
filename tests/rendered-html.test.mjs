import assert from "node:assert/strict";
import test from "node:test";

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("renders the signal index", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Earth Signals<\/title>/i);
  assert.match(html, /Live geophysical signals/);
  assert.match(html, /EarthScope/);
  assert.match(html, /ORFEUS/);
  assert.match(html, /Hydrophone/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape/);
});

test("renders source routes", async () => {
  for (const path of ["/earthscope", "/orfeus", "/ground-motion", "/hydrophone", "/infrasound", "/das"]) {
    const response = await render(path);
    assert.equal(response.status, 200, path);
  }
});

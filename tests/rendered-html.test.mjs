import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

for (const path of ["/", "/earthscope/steps"]) {
  test(`renders Seismic Bass at ${path}`, async () => {
    const response = await render(path);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /<title>Seismic Bass — Earth Signals<\/title>/i);
    assert.match(html, /single bass voice/);
    assert.match(html, /CO\.BIRD\.00\.HHZ/);
    assert.match(html, />hold note</);
    assert.match(html, />hold source</);
    assert.doesNotMatch(html, /About BPM/);
  });
}

test("builds the voice from the seismic buffer", async () => {
  const [engine, instrument] = await Promise.all([
    readFile(new URL("../app/earthscope/audioEngine.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/earthscope/SeismicInstrument.tsx", import.meta.url), "utf8"),
  ]);
  assert.equal((engine.match(/const rendered = makeBuffer/g) ?? []).length, 2);
  assert.equal((engine.match(/source\.buffer = rendered\.buffer/g) ?? []).length, 2);
  assert.doesNotMatch(engine, /createOscillator|decodeAudioData|new Audio\s*\(/);
  assert.match(instrument, /const signal = useEarthScope\(\)/);
  assert.match(instrument, /samples: heldRef\.current\?\.samples \?\? samplesRef\.current/);
});

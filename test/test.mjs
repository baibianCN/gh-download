import worker, { resolveTarget } from "../src/worker.js";
import assert from "node:assert";
assert.equal(resolveTarget("/https://github.com/a/b/releases/download/v1/f.zip").href,
  "https://github.com/a/b/releases/download/v1/f.zip");
assert.equal(resolveTarget("/a/b/releases/download/v1/f.zip").hostname, "github.com");
assert.equal(resolveTarget("/a/b/archive/refs/heads/main.zip").pathname, "/a/b/archive/refs/heads/main.zip");
assert.equal(resolveTarget("/raw/a/b/main/x.txt").href, "https://raw.githubusercontent.com/a/b/main/x.txt");
assert.equal(resolveTarget("/a/b/blob/main/x.txt").pathname, "/a/b/raw/main/x.txt");
assert.equal(resolveTarget("/https://evil.example/x"), null);
assert.equal(resolveTarget("/a/b"), null);

// Range passthrough + streaming + attachment name
let seen;
globalThis.fetch = async (u, init) => { seen = init;
  return new Response("partial", { status: 206, headers: {
    "content-range": "bytes 0-6/100", "content-length": "7" } }); };
const res = await worker.fetch(new Request(
  "https://dl.example/https://github.com/a/b/releases/download/v1/f.zip",
  { headers: { range: "bytes=0-6" } }), {});
assert.equal(res.status, 206);
assert.equal(seen.headers.get("range"), "bytes=0-6");
assert.match(res.headers.get("content-disposition"), /f\.zip/);
assert.equal(await res.text(), "partial");
console.log("all tests passed");

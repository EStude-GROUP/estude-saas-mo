const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { createProdProxy, targetFor } = require("../scripts/prod-proxy.cjs");

function rewrite({ dev = true, flag = "1", hostname = "localhost", browser = true } = {}) {
  const context = {
    __DEV__: dev, URL, process: { env: { EXPO_PUBLIC_WEB_PROD_PROXY: flag } },
    exports: {}, ...(browser ? { window: { location: { hostname } } } : {}),
  };
  const source = fs.readFileSync(path.join(__dirname, "../src/config/web-prod-proxy.ts"), "utf8");
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, context);
  return context.exports.webProdUrl;
}
const listen = (server) => new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server.address().port)));
const close = (server) => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });

test("web proxy is opt-in, local and dev-only; tenant/storage URLs stay unchanged", () => {
  const api = "https://student-lequydon.estude.io.vn/api/v1/auth/me?x=1";
  assert.equal(rewrite()(api), "http://127.0.0.1:8096/__prod/student-lequydon.estude.io.vn/api/v1/auth/me?x=1");
  for (const setting of [{ dev: false }, { flag: "" }, { browser: false }, { hostname: "mobile.estude.io.vn" }]) {
    assert.equal(rewrite(setting)(api), api);
  }
  for (const url of ["https://storage.test/upload?signature=abc", "https://teacher-lequydon.estude.io.vn/api/v1/auth/me", "https://evil.test/api/v1/auth/me", "https://student-lequydon.estude.io.vn/", "http://student-demo.localhost:8091/api/v1/auth/me"]) {
    assert.equal(rewrite()(url), url);
  }
});

test("proxy rejects external destinations, credentials, ports and paths outside the API", () => {
  assert.equal(targetFor("/__prod/saas-api.estude.io.vn/api/v1/public/schools?q=abc").hostname, "saas-api.estude.io.vn");
  for (const route of ["/__prod/evil.test/api/v1/auth/me", "/__prod/localhost/api/v1/auth/me", "/__prod/saas-api.estude.io.vn:443/api/v1/auth/me", "/__prod/saas-api.estude.io.vn@evil.test/api/v1/auth/me", "/__prod/saas-api.estude.io.vn/admin", "/__prod/saas-api.estude.io.vn/api/v1/../../admin"]) {
    assert.equal(targetFor(route), null);
  }
});

test("proxy preserves bearer auth, JSON and multipart bytes while isolating cookies and origins", async () => {
  const received = [];
  const remote = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    received.push({ method: req.method, url: req.url, headers: req.headers, body: Buffer.concat(chunks).toString() });
    res.writeHead(401, { "content-type": "application/json", "set-cookie": "secret=not-for-localhost; Secure" });
    res.end('{"success":false,"message":"Token required"}');
  });
  const remotePort = await listen(remote);
  const proxy = createProdProxy({ request: (target, options, callback) => http.request(`http://127.0.0.1:${remotePort}${target.pathname}${target.search}`, options, callback) });
  const port = await listen(proxy);
  try {
    const url = `http://127.0.0.1:${port}/__prod/student-lequydon.estude.io.vn/api/v1/auth/me?x=1`;
    const preflight = await fetch(url, { method: "OPTIONS", headers: { Origin: "http://localhost:8094" } });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), "http://localhost:8094");
    const blocked = await fetch(url, { headers: { Origin: "https://evil.test" } });
    assert.equal(blocked.status, 403);
    assert.equal(received.length, 0);
    for (const [body, contentType] of [['{"hello":"world"}', "application/json"], ["--boundary\r\nfile-bytes\r\n--boundary--", "multipart/form-data; boundary=boundary"]]) {
      const response = await fetch(url, {
        method: "POST", body,
        headers: { Origin: "http://localhost:8094", Authorization: "Bearer fixture-token", Cookie: "local-secret=yes", "Content-Type": contentType },
      });
      assert.equal(response.status, 401);
      assert.equal(response.headers.get("set-cookie"), null);
      assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:8094");
      assert.equal((await response.json()).message, "Token required");
      const upstream = received.at(-1);
      assert.equal(upstream.body, body);
      assert.equal(upstream.headers.authorization, "Bearer fixture-token");
      assert.equal(upstream.headers.cookie, undefined);
      assert.equal(upstream.headers.origin, "https://student-lequydon.estude.io.vn");
      assert.equal(upstream.headers["content-type"], contentType);
      assert.equal(upstream.url, "/api/v1/auth/me?x=1");
    }
  } finally {
    await close(proxy);
    await close(remote);
  }
});

test("chat WebSocket upgrade preserves the handshake and forwards bidirectional frames", async () => {
  const remote = http.createServer();
  let remoteSocket;
  remote.on("upgrade", (req, socket) => {
    remoteSocket = socket;
    assert.equal(req.headers.origin, "https://student-lequydon.estude.io.vn");
    const accept = createHash("sha1").update(req.headers["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    socket.on("data", (data) => socket.write(data));
  });
  const remotePort = await listen(remote);
  const proxy = createProdProxy({ request: (target, options, callback) => http.request(`http://127.0.0.1:${remotePort}${target.pathname}`, options, callback) });
  const port = await listen(proxy);
  let clientSocket;
  try {
    await new Promise((resolve, reject) => {
      const req = http.request(`http://127.0.0.1:${port}/__prod/student-lequydon.estude.io.vn/api/v1/class-chat/ws`, { headers: {
        Origin: "http://localhost:8094", Connection: "Upgrade", Upgrade: "websocket",
        "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ==", "Sec-WebSocket-Version": "13",
      } });
      req.on("error", reject);
      req.on("upgrade", (res, socket) => {
        clientSocket = socket;
        assert.equal(res.statusCode, 101);
        const frame = Buffer.from([0x81, 0x02, 0x68, 0x69]);
        socket.once("data", (data) => { assert.deepEqual(data, frame); resolve(); });
        socket.setTimeout(2000, () => reject(new Error("Chat frame timed out")));
        socket.write(frame);
      });
      req.end();
    });
  } finally {
    clientSocket?.destroy();
    remoteSocket?.destroy();
    await close(proxy);
    await close(remote);
  }
});

const http = require("node:http");
const https = require("node:https");

const origins = new Set(["http://localhost:8094", "http://127.0.0.1:8094"]);
const requestHeaders = ["accept", "authorization", "content-type", "content-length", "range", "idempotency-key", "x-course-offering-id"];
const responseHeaders = ["content-type", "content-length", "content-encoding", "content-disposition", "content-range", "accept-ranges", "location", "x-request-id"];

function targetFor(path) {
  const match = /^\/__prod\/([^/]+)(\/api\/v1\/.*)$/.exec(path ?? "");
  if (!match || !(match[1] === "saas-api.estude.io.vn" || /^student-[a-z0-9-]+\.estude\.io\.vn$/.test(match[1]))) return null;
  const target = new URL(`https://${match[1]}${match[2]}`);
  return target.pathname.startsWith("/api/v1/") ? target : null;
}

function headersFor(req, target, upgrade = false) {
  // Native mobile requests already use this origin. Never forward browser cookies
  // belonging to other localhost apps, or trust client-supplied proxy headers.
  const headers = { origin: target.origin };
  for (const name of requestHeaders) {
    if (req.headers[name] !== undefined) headers[name] = req.headers[name];
  }
  if (upgrade) {
    headers.connection = "Upgrade";
    headers.upgrade = "websocket";
    for (const name of ["sec-websocket-key", "sec-websocket-version", "sec-websocket-protocol", "sec-websocket-extensions"]) {
      if (req.headers[name] !== undefined) headers[name] = req.headers[name];
    }
  }
  return headers;
}

function createProdProxy({ request = https.request } = {}) {
  const server = http.createServer((req, res) => {
    const origin = req.headers.origin;
    if (origin && !origins.has(origin)) {
      res.writeHead(403).end("Local web origin is not allowed");
      return;
    }
    const target = targetFor(req.url);
    if (!target) {
      res.writeHead(404).end("Unknown production API route");
      return;
    }
    if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Headers", requestHeaders.join(", "));
    res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Expose-Headers", "Content-Disposition, X-Request-ID");
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "OPTIONS") {
      res.writeHead(204).end();
      return;
    }
    const upstream = request(target, { method: req.method, headers: headersFor(req, target) }, (remote) => {
      for (const name of responseHeaders) {
        if (remote.headers[name] !== undefined) res.setHeader(name, remote.headers[name]);
      }
      res.writeHead(remote.statusCode ?? 502);
      remote.on("error", () => res.destroy());
      remote.pipe(res);
    });
    upstream.setTimeout(120_000, () => upstream.destroy(new Error("Upstream timeout")));
    upstream.on("error", () => {
      if (!res.headersSent) res.writeHead(502).end("Production API is unavailable");
      else res.destroy();
    });
    req.on("aborted", () => upstream.destroy());
    res.on("close", () => upstream.destroy());
    req.pipe(upstream);
  });

  server.on("upgrade", (req, socket, head) => {
    const target = targetFor(req.url);
    if (!origins.has(req.headers.origin) || !target || target.pathname !== "/api/v1/class-chat/ws") {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    const upstream = request(target, { headers: headersFor(req, target, true) });
    upstream.setTimeout(30_000, () => upstream.destroy());
    upstream.on("upgrade", (remote, peer, remoteHead) => {
      peer.setTimeout(0);
      socket.write(`HTTP/1.1 ${remote.statusCode} ${remote.statusMessage}\r\n`);
      for (let i = 0; i < remote.rawHeaders.length; i += 2) {
        // No upstream session cookie is stored on localhost.
        if (remote.rawHeaders[i].toLowerCase() !== "set-cookie")
          socket.write(`${remote.rawHeaders[i]}: ${remote.rawHeaders[i + 1]}\r\n`);
      }
      socket.write("\r\n");
      if (head.length) peer.write(head);
      if (remoteHead.length) socket.write(remoteHead);
      peer.on("error", () => socket.destroy());
      socket.on("error", () => peer.destroy());
      socket.on("close", () => peer.destroy());
      peer.on("close", () => socket.destroy());
      peer.pipe(socket).pipe(peer);
    });
    upstream.on("response", (remote) => {
      remote.resume();
      socket.end(`HTTP/1.1 ${remote.statusCode ?? 502} Upstream rejected\r\nConnection: close\r\n\r\n`);
    });
    upstream.on("error", () => socket.destroy());
    socket.on("error", () => upstream.destroy());
    upstream.end();
  });
  return server;
}

module.exports = { createProdProxy, targetFor };

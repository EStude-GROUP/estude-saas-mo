const { spawn } = require("node:child_process");
const { createProdProxy } = require("./prod-proxy.cjs");

const server = createProdProxy();
const sockets = new Set();
server.on("connection", (socket) => {
  sockets.add(socket);
  socket.on("close", () => sockets.delete(socket));
});
let expo;
function stop(signal = "SIGTERM") {
  expo?.kill(signal);
  server.close();
  server.closeAllConnections();
  for (const socket of sockets) socket.destroy();
}
server.on("error", (error) => {
  console.error(`Không thể mở proxy cổng 8096: ${error.message}`);
  stop();
  process.exitCode = 1;
});
server.listen(8096, "127.0.0.1", () => {
  console.log("Mobile web dùng production: http://localhost:8094 (proxy 127.0.0.1:8096)");
  expo = spawn(process.execPath, [require.resolve("expo/bin/cli"), "start", "--web", "--localhost", "--port", "8094", "--clear"], {
    stdio: "inherit",
    env: {
      ...process.env,
      EXPO_PUBLIC_WEB_PROD_PROXY: "1",
      EXPO_PUBLIC_SCHOOL_DIRECTORY_URL: "https://saas-api.estude.io.vn/api/v1",
      EXPO_PUBLIC_SCHOOL_BASE_DOMAIN: "estude.io.vn",
    },
  });
  expo.on("exit", (code) => { stop(); process.exitCode = code ?? 0; });
  expo.on("error", (error) => { console.error(error.message); stop(); process.exitCode = 1; });
});
process.on("SIGINT", () => stop("SIGINT"));
process.on("SIGTERM", () => stop());

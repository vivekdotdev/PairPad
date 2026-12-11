import express from "express";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { Server } from "socket.io";
import { YSocketIO } from "y-socket.io/dist/server";

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);
new YSocketIO(io).initialize();

app.get("/health", (_req, res) => {
  res.json({ message: "ok", success: true });
});
app.use(express.static(fileURLToPath(new URL("../Frontend/dist/", import.meta.url))));

const port = Number(process.env.PORT || 3000);
httpServer.listen(port, () => {
  console.log(`PairPad listening on port ${httpServer.address().port}`);
});

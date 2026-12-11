import process from "node:process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const backend = process.env.PAIRPAD_BACKEND_URL || "http://localhost:3000";
const proxy = {
  "/socket.io": { target: backend, ws: true },
  "/health": { target: backend },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy },
  preview: { proxy },
});

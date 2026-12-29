import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

import { handler } from "./server/project.mjs";

// The project to show: the folder of any clone. Without it, the project this dashboard is in.
const repo = process.env.PROJECT ?? fileURLToPath(new URL("..", import.meta.url));

const project: Plugin = {
  name: "project",
  configureServer: (server) => void server.middlewares.use(handler(repo)),
  configurePreviewServer: (server) => void server.middlewares.use(handler(repo)),
};

export default defineConfig({
  plugins: [project, tailwindcss(), react()],
  server: { fs: { allow: [".."] } }, // the player of the animations is in design/player
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
  plugins: [
    react(),
    VitePWA({
      disable: !!process.env.TAURI_ENV_PLATFORM,
      manifest: false,
      registerType: "autoUpdate",
      workbox: { globPatterns: ["**/*.{js,html,css,svg,png,ttf,webmanifest}"] },
    }),
  ],
});

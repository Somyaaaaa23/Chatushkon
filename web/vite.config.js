import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Pure single-file frontend build; Vercel routes /api/* and JSON artifacts to the FastAPI `app` service.
export default defineConfig({
  base: "/",
  plugins: [react(), viteSingleFile()],
  server: {
    // Set VITE_NO_API=1 to serve pulse.json / dts_model.json from web/public without the FastAPI backend.
    proxy: process.env.VITE_NO_API
      ? { "/api": "http://localhost:8000" }
      : {
          "/api": "http://localhost:8000",
          "/pulse.json": "http://localhost:8000",
          "/dts_model.json": "http://localhost:8000",
        },
  },
});

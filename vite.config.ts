import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { localAdminAuth } from "./local-auth.ts";

export default defineConfig({
  plugins: [localAdminAuth(), react(), tailwindcss()],
  server: {
    allowedHosts: ["initprompt.com", "www.initprompt.com"],
  },
});

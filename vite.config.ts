import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// GitHub Pages project site: https://theoreman.github.io/CalcRevolutions/
export default defineConfig({
  base: "/CalcRevolutions/",
  plugins: [react()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});

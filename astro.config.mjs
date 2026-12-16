import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://www.hill.us.org",
  output: "static",
  trailingSlash: "never",
  build: {
    format: "file",
  },
});

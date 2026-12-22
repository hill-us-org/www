import { satteri } from "@astrojs/markdown-satteri";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://www.hill.us.org",
  output: "static",
  trailingSlash: "never",
  build: {
    format: "file",
  },
  markdown: {
    processor: satteri({ features: { smartPunctuation: false } }),
  },
});

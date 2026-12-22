import type { APIRoute } from "astro";
import { pages, site } from "../data/site";
import { essays } from "../data/writing";

export const GET: APIRoute = () => {
  const paths = [...pages.map((page) => page.href), ...essays.map((essay) => essay.href)];
  const urls = paths
    .map((path) => {
      const loc = path === "/" ? `${site.url}/` : `${site.url}${path}`;
      return `  <url><loc>${loc}</loc></url>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};

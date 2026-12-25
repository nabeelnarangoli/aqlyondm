import { readFileSync } from "node:fs";
import { buildSeoReport } from "./scripts/seo-report.mjs";

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy("src/uploads");
  eleventyConfig.addPassthroughCopy("src/_redirects");   // old WordPress links → /blog/…
  eleventyConfig.addPassthroughCopy("src/admin");
  eleventyConfig.ignores.add("src/admin/**");
  // Event module front end (event pages, badges, /manage, check-in): copied as-is to the site root
  eleventyConfig.addPassthroughCopy({ "src/ev-static": "/" });
  eleventyConfig.ignores.add("src/ev-static/**");
  eleventyConfig.addPassthroughCopy({ "src/assets/img/favicon.png": "favicon.png" });

  const notDraft = (item) => !item.data.draft;
  const byDateDesc = (a, b) => b.date - a.date;
  const byOrder = (a, b) => (a.data.order ?? 999) - (b.data.order ?? 999);

  eleventyConfig.addCollection("posts", (api) =>
    api.getFilteredByGlob("src/blog/posts/*.md").filter(notDraft).sort(byDateDesc)
  );
  eleventyConfig.addCollection("testimonials", (api) =>
    api.getFilteredByGlob("src/testimonials/*.md").filter(notDraft).sort(byOrder)
  );
  eleventyConfig.addCollection("clients", (api) =>
    api.getFilteredByGlob("src/clients/*.md").filter(notDraft).sort(byOrder)
  );
  eleventyConfig.addCollection("events", (api) =>
    api.getFilteredByGlob("src/events/*.md").filter(notDraft).sort(byDateDesc)
  );

  eleventyConfig.addFilter("readableDate", (d) =>
    new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
  );
  eleventyConfig.addFilter("isoDate", (d) => new Date(d).toISOString());
  eleventyConfig.addFilter("limit", (arr, n) => (arr || []).slice(0, n));
  eleventyConfig.addFilter("year", () => new Date().getFullYear());
  eleventyConfig.addFilter("waDigits", (s) => String(s || "").replace(/[^0-9]/g, ""));
  eleventyConfig.addFilter("readingTime", (html) => {
    const words = String(html || "").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 220));
  });
  eleventyConfig.addFilter("pad2", (n) => String(n).padStart(2, "0"));
  eleventyConfig.addFilter("initial", (s) => String(s || "?").trim().charAt(0).toUpperCase());
  eleventyConfig.addFilter("letters", (s) => String(s || "").split(""));
  // LocalBusiness structured data for one office: site.json gives name, phone and address text;
  // src/_data/locations.json adds the full postal address, areas served, hours and map link.
  eleventyConfig.addFilter("officeByLabel", (offices, label) => (offices || []).find((o) => o.label === label));
  eleventyConfig.addFilter("officeSchema", (o, site, locations) => {
    const extra = (locations && locations[o.label]) || {};
    const x = extra.schema || {};
    const abs = (p) => { try { return new URL(p, site.url).toString(); } catch { return p; } };
    const data = {
      "@context": "https://schema.org",
      "@type": "ProfessionalService",
      "@id": abs((extra.page || "/") + "#business"),
      "name": o.company,
      "parentOrganization": { "@id": site.url + "/#organization" },
      "url": abs(extra.page || "/"),
      "image": abs("/img/og-default.png"),
      "logo": abs("/assets/img/aqlyon-logo.png"),
      "telephone": o.phone,
      "email": site.email,
      "address": x.address || { "@type": "PostalAddress", "streetAddress": o.address },
    };
    if (x.geo) data.geo = { "@type": "GeoCoordinates", ...x.geo };
    if (x.areaServed) data.areaServed = x.areaServed.map((name) => ({ "@type": "City", name }));
    if (x.openingHours) data.openingHours = x.openingHours;
    if (x.hasMap) data.hasMap = x.hasMap;
    return data;
  });
  eleventyConfig.addFilter("absoluteUrl", (path, base) => {
    try { return new URL(path, base).toString(); } catch { return path; }
  });

  // Whole-site SEO report for the dashboard at /seo (written to _site/seo/report.json)
  eleventyConfig.on("eleventy.after", async ({ results, dir }) => {
    const site = JSON.parse(readFileSync("src/_data/site.json", "utf8"));
    const r = await buildSeoReport(results, dir.output, site);
    console.log(`[seo] ${r.summary.pages} pages checked, average score ${r.summary.avg}`);
  });

  return {
    dir: { input: "src", includes: "_includes", data: "_data", output: "_site" },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}

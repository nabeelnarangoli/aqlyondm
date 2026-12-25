// Google tag for the "Aqlyon - aqlyondm.com" Analytics property. Loads only on Netlify production builds (main), so staging previews don't count as visits.
export default {
  googleTag: "GTM-KRKKHSXR",
  enabled: process.env.CONTEXT === "production",
};

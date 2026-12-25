/** The address of the site, for links in search results and previews. */
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const siteUrl = new URL(process.env.SITE_URL || (host ? `https://${host}` : 'http://localhost:3000'));

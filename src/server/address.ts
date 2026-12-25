/** The address of the site, for links in search results and previews. */
const live = process.env.VERCEL ? 'https://hewansirak.pro.et' : 'http://localhost:3000';
export const siteUrl = new URL(process.env.SITE_URL || live);

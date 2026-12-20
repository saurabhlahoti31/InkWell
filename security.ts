export const securityHeaders = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Content-Security-Policy":
    "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline' " +
    (process.env.NODE_ENV === "development" ? "'unsafe-eval' " : "") +
    "https://challenges.cloudflare.com https://*.googlesyndication.com https://*.googletagmanager.com https://*.doubleclick.net https://*.google.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self' https: wss:; frame-src https://www.youtube-nocookie.com https://www.instagram.com https://challenges.cloudflare.com https://*.google.com https://*.doubleclick.net https://*.googlesyndication.com",
};

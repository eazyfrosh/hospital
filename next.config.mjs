const config = {
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ["firebase-admin", "node:sqlite"],
  experimental: { cpus: 2 },
  images: { unoptimized: false },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "X-Frame-Options",
            value:
              process.env.NODE_ENV === "development" ? "SAMEORIGIN" : "DENY",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' " +
              (process.env.NODE_ENV === "development" ? "'unsafe-eval' " : "") +
              "https://www.google.com https://www.gstatic.com; connect-src 'self' https://*.googleapis.com https://*.firebaseapp.com; frame-src 'self' https://*.firebaseapp.com https://www.google.com; img-src 'self' data: blob:; form-action 'self'; frame-ancestors " +
              (process.env.NODE_ENV === "development" ? "'self'" : "'none'") +
              "; object-src 'none'; base-uri 'none'",
          },
        ],
      },
    ];
  },
};
export default config;

import type { NextConfig } from "next";

const supabase = (() => {
  try { const u = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || ""); return { host: u.hostname, port: u.port, protocol: u.protocol.replace(":", "") as "http" | "https" }; }
  catch { return null; }
})();

const nextConfig: NextConfig = {
  serverExternalPackages: ["nodemailer"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
      // Self-hosted Supabase or a custom domain
      ...(supabase && !supabase.host.endsWith(".supabase.co")
        ? [{ protocol: supabase.protocol, hostname: supabase.host, port: supabase.port, pathname: "/storage/v1/object/public/**" }]
        : []),
    ],
  },
  // Old static-site URLs that ended in /index.html keep working.
  async redirects() {
    return [{ source: "/:path*/index.html", destination: "/:path*", permanent: true }];
  },
};

export default nextConfig;

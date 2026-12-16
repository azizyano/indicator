import { origin } from "@/lib/security/env";
export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/widget"] },
    sitemap: origin() + "/sitemap.xml",
  };
}

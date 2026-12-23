import { origin } from "@/lib/security/env";
export default function sitemap() {
  return [
    "",
    "cyber-risk",
    "research",
    "lab",
    "scenarios",
    "ssie",
    "support",
    "research-notes",
    "methodology",
    "about",
    "api-docs",
    "builder",
    "daily",
    "sources",
    "privacy",
    "terms",
    "disclaimer",
  ].map((path) => ({ url: origin() + "/" + path }));
}

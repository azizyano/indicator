import { XMLParser, XMLValidator } from "fast-xml-parser";
import { z } from "zod";
import { external } from "../security/guard";
import type { CyberEvent } from "./archive-format";

export const cyberSources = {
  github: {
    name: "GitHub",
    url: "https://www.githubstatus.com/api/v2/incidents.json",
    docs: "https://www.githubstatus.com/history",
  },
  vercel: {
    name: "Vercel",
    url: "https://www.vercel-status.com/api/v2/incidents.json",
    docs: "https://www.vercel-status.com/history",
  },
  cloudflare: {
    name: "Cloudflare",
    url: "https://www.cloudflarestatus.com/api/v2/incidents.json",
    docs: "https://www.cloudflarestatus.com/api",
  },
  google: {
    name: "Google Cloud",
    url: "https://status.cloud.google.com/incidents.json",
    docs: "https://status.cloud.google.com/",
  },
  azure: {
    name: "Azure",
    url: "https://azure.status.microsoft/en-us/status/feed/",
    docs: "https://azure.status.microsoft/en-us/status",
  },
  aws: {
    name: "AWS",
    url: "https://status.aws.amazon.com/rss/all.rss",
    docs: "https://health.aws.amazon.com/health/status",
  },
  cisa: {
    name: "CISA",
    url: "https://www.cisa.gov/news-events/directives/all",
    docs: "https://www.cisa.gov/news-events/directives",
  },
  nist: {
    name: "NIST",
    url: "https://www.nist.gov/news-events/news/rss.xml",
    docs: "https://csrc.nist.gov/Projects/post-quantum-cryptography/news",
  },
} as const;
export type CyberSource = keyof typeof cyberSources;
const text = z.string().min(1).max(240);
const cfIncident = z.object({
  id: text,
  started_at: z.string().nullish(),
  created_at: z.string(),
  resolved_at: z.string().nullish(),
  shortlink: z.string(),
  impact: text,
  status: text,
});
const gcpIncident = z.object({
  id: text,
  begin: z.string(),
  created: z.string(),
  end: z.string().nullish(),
  status_impact: text,
  uri: z.string(),
});
const rssItem = z.object({
  guid: z.string().optional(),
  title: z.string(),
  link: z.string(),
  pubDate: z.string(),
});
const iso = (time: unknown) =>
  typeof time === "string" && Number.isFinite(Date.parse(time))
    ? new Date(time).toISOString()
    : null;

export function parseCyber(id: CyberSource, raw: string, now: string) {
  const source = cyberSources[id];
  const events: CyberEvent[] = [];
  let windowStart = Infinity;
  function add(
    fields: Pick<
      CyberEvent,
      | "id"
      | "url"
      | "title"
      | "kind"
      | "published"
      | "began"
      | "ended"
      | "active"
      | "severity"
    >,
  ) {
    if (
      fields.published > now ||
      (fields.began && fields.began > now) ||
      (fields.ended && fields.ended > now)
    )
      return;
    events.push({
      ...fields,
      source: source.name,
      operator: source.name,
      sector:
        id === "cisa"
          ? "Government"
          : id === "nist"
            ? "Standards"
            : id === "cloudflare"
              ? "Internet infrastructure"
              : "Cloud infrastructure",
      cause: "unknown",
      confidence: fields.active === null ? 0.8 : 0.95,
    });
  }
  if (id === "google") {
    for (const item of z.array(gcpIncident).parse(JSON.parse(raw))) {
      if (!/^incidents\/[A-Za-z0-9-]+$/.test(item.uri)) continue;
      const published = iso(item.created),
        began = iso(item.begin),
        ended = iso(item.end);
      if (!published || !began)
        throw Error("Google incident timestamp invalid");
      if (
        !["SERVICE_DISRUPTION", "SERVICE_OUTAGE"].includes(item.status_impact)
      )
        continue;
      add({
        id: item.id,
        url: new URL(item.uri, source.docs).href,
        title:
          item.status_impact === "SERVICE_OUTAGE"
            ? "Google Cloud service outage"
            : "Google Cloud service disruption",
        kind: "outage",
        published,
        began,
        ended,
        active: !item.end,
        severity: item.status_impact === "SERVICE_OUTAGE" ? 75 : 45,
      });
    }
  } else if (id === "cloudflare" || id === "github" || id === "vercel") {
    for (const item of z
      .object({ incidents: z.array(cfIncident) })
      .parse(JSON.parse(raw)).incidents) {
      const url =
        id === "cloudflare"
          ? external(item.shortlink, ["www.cloudflarestatus.com"])
          : /^[a-z0-9]+$/i.test(item.id)
            ? new URL("/incidents/" + item.id, source.docs).href
            : null;
      const published = iso(item.created_at),
        began = iso(item.started_at ?? item.created_at),
        ended = iso(item.resolved_at);
      if (!url || !published || !began)
        throw Error("Cloudflare incident metadata invalid");
      if (
        !["minor", "major", "critical"].includes(item.impact) ||
        item.status === "scheduled"
      )
        continue;
      add({
        id: item.id,
        url,
        title: source.name + " " + item.impact + " disruption",
        kind: "outage",
        published,
        began,
        ended,
        active: !["resolved", "postmortem"].includes(item.status) && !ended,
        severity:
          item.impact === "minor" ? 25 : item.impact === "major" ? 55 : 75,
      });
    }
  } else if (id === "cisa") {
    const publishedCards = [
      ...raw.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi),
    ];
    if (!publishedCards.length) throw Error("CISA directive index unavailable");
    for (const [, card] of publishedCards) {
      if (!/class="c-teaser__meta"\s*>\s*Emergency Directive\s*</i.test(card))
        continue;
      // Use the original numbered directive only. Revisions and supplemental
      // guidance are neither a new emergency nor independent confirmation.
      const link =
        /<a href="(\/news-events\/directives\/ed-(\d{2}-\d{2})-[a-z0-9-]+)"/i.exec(
          card,
        );
      if (!link) continue;
      const published = iso(/<time datetime="([^"]+)"/i.exec(card)?.[1]);
      if (!published) throw Error("CISA directive publication date missing");
      add({
        id: "ED-" + link[2],
        url: source.docs,
        title: "CISA Emergency Directive " + link[2],
        kind: "directive",
        published,
        began: null,
        ended: null,
        active: null,
        severity: 65,
      });
    }
    if (!events.length)
      throw Error("No verified original directives in CISA index");
  } else {
    if (/<!DOCTYPE|<!ENTITY/i.test(raw) || XMLValidator.validate(raw) !== true)
      throw Error("Invalid official RSS");
    const channel = new XMLParser({
      removeNSPrefix: true,
      processEntities: false,
      parseTagValue: false,
    }).parse(raw).rss?.channel;
    if (!channel || typeof channel.title !== "string")
      throw Error("Official RSS channel missing");
    const host = new URL(source.url).hostname;
    for (const entry of [channel.item ?? []].flat()) {
      const check = rssItem.safeParse(entry);
      if (!check.success) continue;
      const item = check.data,
        published = iso(item.pubDate),
        url = external(item.link, [host]);
      if (!published || !url) continue;
      if (published <= now)
        windowStart = Math.min(windowStart, Date.parse(published));
      if (
        id === "nist" &&
        /post.quantum|quantum.resistant|quantum.safe/i.test(item.title) &&
        /standard|migrat|transition|guidance/i.test(item.title)
      ) {
        add({
          id: item.guid?.slice(0, 200) ?? url.slice(0, 200),
          url,
          title: item.title.slice(0, 240),
          kind: "pqc",
          published,
          began: null,
          ended: null,
          active: null,
          severity: 35,
        });
      }
      if (
        (id === "aws" || id === "azure") &&
        !/maintenance|scheduled change/i.test(item.title)
      ) {
        const report = item.guid && external(item.guid, [host]);
        add({
          id: (item.guid ?? published).slice(0, 200),
          url: report || url,
          title: source.name + " service status notice",
          kind: "outage",
          published,
          began: null,
          ended: null,
          active: null,
          severity: 0,
        });
      }
    }
  }
  return {
    // For a valid empty status feed this time records a successful check of
    // that feed, not the timestamp of an incident.
    observedAt: now,
    windowStart,
    data: events
      .sort((a, b) => b.published.localeCompare(a.published))
      .slice(0, 100),
  };
}

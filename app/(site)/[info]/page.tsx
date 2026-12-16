import { notFound } from "next/navigation";
const pages: Record<string, string[]> = {
  about: [
    "About SwanClock AI",
    "Detect emerging risks. Understand market anomalies. Stay informed.",
    "SwanClock combines quantitative measures with traceable evidence. The public research prototype uses a deterministic simulation for the global panel. The historical lab uses a separate US Treasury study. No subscription is required.",
  ],
  privacy: [
    "Privacy policy",
    "SwanClock does not set advertising cookies or use visitor data for trading. The hosting provider may process IP addresses and request logs to deliver pages and enforce limits. Our request counter is transient. External links and social sharing services have their own policies.",
    "If Telegram is configured, subscribing saves your private chat identifier, delivery time and most recent alert key. Use /unsubscribe to delete the subscription. Incoming update numbers are retained for up to seven days between maintenance runs. Chat content is not sent to an AI model.",
    "If you choose to support SwanClock, transfers go directly to the displayed public wallet addresses. Public blockchain transactions may be visible on chain. The site does not process card payments or request wallet access.",
  ],
  terms: [
    "Terms of use",
    "Use this experimental public service for informational research. Respect provider rights, source attribution and request limits. Do not remove simulation, freshness or attribution notices from embedded displays.",
    "Availability and accuracy are not guaranteed. API shapes, model versions and access may change. This site offers no brokerage, accounts or transaction execution. Third-party content remains subject to its own terms.",
  ],
  disclaimer: [
    "Financial risk disclaimer",
    "SwanClock is an informational research tool. It does not offer investment advice, recommend trades or estimate the probability of a crash. Markets can move without warning. Scores may be incomplete, stale, simulated or wrong.",
    "Historical descriptions cannot establish future performance. Verify information independently before making financial decisions.",
  ],
};
type Props = { params: Promise<{ info: string }> };
export async function generateMetadata({ params }: Props) {
  return { title: pages[(await params).info]?.[0] ?? "Page unavailable" };
}
export default async function Page({ params }: Props) {
  const key = (await params).info;
  if (!Object.hasOwn(pages, key)) notFound();
  const [title, ...paragraphs] = pages[key];
  return (
    <article className="prose">
      <h1>{title}</h1>
      {paragraphs.map((p) => (
        <p key={p}>{p}</p>
      ))}
    </article>
  );
}

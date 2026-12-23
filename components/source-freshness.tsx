import { freshness, statusLabels } from "@/lib/data/freshness";

export const utcLabel = (value: string | null) =>
  value
    ? value.length === 10
      ? value
      : value.slice(0, 16).replace("T", " ") + " UTC"
    : "—";

export function SourceFreshness({
  health,
}: {
  health: ReturnType<typeof freshness>;
}) {
  return (
    <div className="source-freshness">
      <span
        className={
          health.status === "stale" || health.status === "unavailable"
            ? "treasury-warning"
            : "muted"
        }
      >
        {statusLabels[health.status]}
      </span>
      <span>
        Latest observation <strong>{utcLabel(health.observedAt)}</strong>
      </span>
      <span>
        Last successful refresh{" "}
        <strong>{utcLabel(health.lastSuccessfulFetch)}</strong>
      </span>
      <span>
        Expected next publication{" "}
        <strong>
          {health.expectedNextUpdate
            ? utcLabel(health.expectedNextUpdate)
            : "On release"}
        </strong>
      </span>
      <span>{health.explanation}</span>
      {health.errorMessage && (
        <span className="treasury-warning">
          {health.errorMessage} · {health.consecutiveFailures} consecutive
          failed checks
        </span>
      )}
    </div>
  );
}

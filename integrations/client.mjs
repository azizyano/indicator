const r = await fetch(new URL("/api/v1/indicators/latest", process.argv[2]));
if (!r.ok) throw Error("Snapshot unavailable");
const { data } = await r.json();
console.log(data.mode, data.freshness, data.score, data.classification);

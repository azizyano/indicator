"use client";
import { useState } from "react";
import { CopyButton } from "./common";
export function Builder({ base }: { base: string }) {
  const [c, set] = useState({
    theme: "dark",
    layout: "full",
    indicator: "risk",
    chart: "1",
    lang: "en",
    width: "400",
  });
  const params = new URLSearchParams(c).toString();
  const code =
    '<iframe title="SwanClock AI" src="' +
    base +
    "/widget?" +
    params.replaceAll("&", "&amp;") +
    '" width="' +
    c.width +
    '" height="' +
    (c.layout === "full" ? 570 : 340) +
    '" style="border:0;max-width:100%" loading="lazy"></iframe>';
  return (
    <div className="twocol">
      <section className="panel list">
        <h2>Customize your widget</h2>
        {Object.entries({
          theme: ["dark", "light"],
          layout: ["full", "compact"],
          indicator: ["risk", "surprise"],
          lang: ["en", "fr"],
          chart: ["1", "0"],
        }).map(([k, choices], i) => (
          <label className="row mt-4" key={k}>
            {
              ["Theme", "Layout", "Indicator", "Language", "Historical chart"][
                i
              ]
            }
            <select
              value={c[k as keyof typeof c]}
              onChange={(e) => set({ ...c, [k]: e.target.value })}
            >
              {choices.map((v) => (
                <option key={v} value={v}>
                  {k === "chart" ? (v === "1" ? "Show" : "Hide") : v}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label className="row my-5">
          Width · {c.width}px
          <input
            type="range"
            min="260"
            max="900"
            step="10"
            value={c.width}
            onChange={(e) => set({ ...c, width: e.target.value })}
          />
        </label>
        <textarea
          aria-label="Embed code"
          rows={5}
          readOnly
          value={code}
          onClick={(e) => e.currentTarget.select()}
        />
        <CopyButton value={code} label="Copy iframe" />
      </section>
      <section className="panel list">
        <h2>Preview</h2>
        <p>Public embed · no API key required</p>
        <iframe
          title="Widget preview"
          width={c.width}
          height={c.layout === "full" ? 570 : 340}
          className="max-w-full mx-auto"
          src={"/widget?" + params}
        />
      </section>
    </div>
  );
}

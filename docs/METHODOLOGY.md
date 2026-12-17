# Research notes for sc-0.1.0-shadow

## Published market data

The headline chart uses the published [OFR Financial Stress Index](https://www.financialresearch.gov/financial-stress-index/) in its original units. Positive readings indicate above-average stress and negative ones below-average stress. Each observation has separate contributions by category and region. Adding both breakdowns together would double-count stress. OFR reports with a two-business-day lag and can revise past values.

For observation t, take the preceding 252 observations, count one for each reading below the value at t and half for each tie, then multiply by 100/252. This trailing percentile excludes t from its reference distribution. It is a display statistic, separate from the six-factor model. The original series can be below zero even if the recent percentile is high. A short or delayed history suppresses the dial.

ECB euro reference rates are displayed as quoted units per euro and are for information only. Treasury yields are par rates in percent. Federal Reserve releases retain their original publication times. Those feeds provide context without changing the rank, model weights, alert thresholds or Scenario Lab baseline.

## Six-factor index

The [published methodology](../app/(site)/methodology/page.tsx) records the equations and thresholds. See [model record](models/sc-0.1.0-shadow.md), [frozen protocol](../research/PROTOCOL.md), [study results](../research/results.json) and [source registry](DATA_SOURCES.md).

The model requires all six factors. Financial, news, cross-market, technology, geopolitics and liquidity weights are 25, 20, 20, 15, 10 and 10 percent. index(values, weights) allows controlled alternatives summing to one. Contributions are w times component value. A full panel is required. Confidence is a data-quality heuristic and declines with disagreement and missing coverage. Synthetic source reliability and liquidity are fixture parameters. The specialized clocks have no promoted models.

## Two separate studies

The shared example is deterministic. Its reference fixture has 450 synthetic weekdays ending 2026-11-30. Burn-in leaves 288 displayed points. From 2026-12-01 the generator continues the same random sequence with one observation per calendar day at 00:00 UTC. The date is a simulation step. Prices, funding, correlations and example headlines are synthetic. The original terminal shock and Bitcoin reversal stop at the reference boundary. Adding days leaves earlier scores unchanged. The example has no claim to follow real exchange calendars. The model consumes aligned closes, requires positive inputs, rejects gaps longer than five calendar days and never uses future prices. A real global deployment needs exchange-specific holiday and time-zone alignment, independently scored narratives and a licensed funding measure.

The Treasury replay uses daily changes in 2, 5, 10 and 30-year par yields with no news term. Only contemporaneous dimensions with available data are used, with no return imputation. A 15% ridge regularizes the long-window correlation. Power iteration estimates the first component in 24 steps. The difference in recent means is a simple change-point heuristic. Ranks use half credit for ties. There is no learned production model. The experimental forest refits annually on at most the last 504 earlier complete rows. The lab includes the historical rate percentiles and a separately labeled simulation compared with equal weights.

The retrospective post-2019 period contains 1,734 eligible windows. The four-tenor diagnostic found 26 of 217 large windows and generated 168 false alarms. Precision 13.40%, recall 11.98%, false-alarm rate 11.07%, miss rate 88.02%. Removing 5Y gave 14.14% precision and 12.44% recall. The volatility benchmark found 52 of 217, with 24.19% precision and 23.96% recall. No evidence here supports replacing volatility. The timing statistic is conditional on observed hits and does not establish advance warning of a crisis. Calendar slices cannot identify the cause of a yield movement. A November 2022 slice does not test an FTX-specific hypothesis.

## Unresolved validation

These are later vintages. The study does not establish original publication availability. Keep revised macroeconomic data out of prospective studies unless original releases are archived with availability. The vintages helper chooses only revisions visible at a cutoff. Preserve predeclared thresholds, split boundaries and immutable input hashes. Require archived point-in-time constituents to address survivorship. Do not infer label independence from overlapping windows. This sample cannot measure incremental historical news or AI value, VIX comparisons or global false-positive rates. Keep those cells unavailable. Future versions must use a new ID, independently reviewed shadow run, frozen source manifest, held-out results and manual approval. Do not promote based on this example.

## Reproducing sensitivity checks

Run python research/walk_forward.py at the repository root. The script independently recalculates all 288 synthetic composites from the six exported factor inputs, checks agreement within half a hundredth, substitutes a neutral 50 for each signal in turn, tilts each weight by 25% before normalization and masks every tenth news observation. In research/sensitivity.json the mean absolute difference from equal weighting is 1.678 points. All 29 damaged observations were suppressed. These are software controls, not proof of incremental forecasting value.

For release-ledger research, assemble takes session, available, signal and value columns plus an ascending list of session and decision-deadline pairs. Use timezone-aware UTC. Scores, VIX, financial stress and volatility benchmarks must be 0–100 scalars normalized against strictly earlier data. An optional ai_review input is a contemporaneously archived human review flag (0 or 1). Do not retrospectively label it with a modern model. evaluate accepts a separate table indexed by decision deadline with future binary event and label-end timestamp (end). It purges crossings at chronological splits and compares candidates on eligible rows. Compare like-for-like masks when data availability differs. The illustrative 60-point alert threshold is fixed in code. A neutralized news component still leaves the narrative contribution within Surprise, so a complete news ablation would require recomputing Surprise on a licensed market-only panel.
## Scenario Lab

The lab illustrates sensitivity to assumptions. It starts at the dashboard snapshot only if all six factors are in range and the score and band agree with the model. A stale, missing or inconsistent live snapshot disables the lab. The public demo uses synthetic data. No output is saved to the indicator, API, alert system or trading account.

For each starting factor `x`, a requested change `d` in points produces target `z = clamp(x + d, 0, 100)`. At elapsed time `t` in calendar days the factor is `x + (z − x) × min(t / D, 1)`, where `D` is the time to full effect. The shared SwanClock index combines these levels with the same fixed weights at every step. A 24-hour path samples every four hours. Longer paths sample daily. Recent sessions and forward calendar time have separate horizontal scales, with a boundary at Start. The display rounds scores and individual contributions to two decimals.

Recovery, Base case, Bearish and Extreme stress are fixed examples. The editable event templates in [scenario-prompt.ts](../lib/scoring/scenario-prompt.ts) cover a 20% Bitcoin fall, oil at $150, a Fed rate increase and a quantum breakthrough. Event sizes do not imply calibrated responses. Other custom inputs explicitly name factors and signed integer point changes between −100 and +100. The parser rejects ambiguous inputs. All paths are deterministic. Their spread is not a probability interval.

The demo replay looks for earlier windows beginning within five points of the starting index, regardless of individual factors. It matches exact UTC calendar dates, excludes the anchor date and ambiguous or missing endpoints, and selects disjoint windows from newest to oldest. The median and range describe simulated changes only. The small sample, simulated series and score-only matching prevent any inference about future performance.

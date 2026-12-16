# SwanClock Spectral Intelligence Engine

Research proposal · 2026-12-16 · Experimental only

## Scope and evidence

The proposed Spectral Intelligence Engine is a research track. It does not replace the current weighted score or imply that any mathematical method predicts financial crises. Arithmetic tensor geometry is a number-theory framework. Its authors' proof claims, even when accompanied by a formalization, do not by themselves demonstrate a connection to market data.

The [OpenAI math repository history](https://github.com/openai/math/blob/main/history.md) lists December 2026 releases, and its [arithmetic tensor geometry manuscript](https://github.com/openai/math/blob/main/preprints/Arithmetic-tensor-geometry-December-11-2026/README.md) is labeled a preprint. Treat the listed conjecture results as author claims while independent mathematical review and publication status are assessed. Do not describe them as universally accepted theorems. The user-supplied notes' statement that there are differing levels of independent verification needs a claim-by-claim source before public repetition.

The cited 2026 study can be identified as Zarifian, Overbeck, Gallus and coauthors, “Crisis detection based on the Marčenko–Pastur law applied to the eigenvalue analysis of the empirical correlation matrix,” published in _Digital Finance_ in 2026. It proposes a Group Mode Ratio based on how many correlation-matrix eigenvalues lie outside Marčenko–Pastur bounds. This is a relevant comparator, not evidence that this SwanClock concentration measure works. Its results need independent replication, universe and window sensitivity, point-in-time data checks, and comparison against simpler volatility and market-mode baselines. Earlier literature already studies correlation-matrix spectra and financial market structure. A 2011 _Physical Review E_ paper compares empirical eigenvalue spectra with random-matrix predictions. A review of financial network entropy explains that distinct entropy definitions measure different structures. A 2016 study found that several simple correlation, eigenvalue and eigenvalue-entropy risk measures did not always perform well against S&P 500 and VIX data. These provide precedent for investigation and reasons to test carefully. They do not establish that concentration signals danger.

## 1. Temperature-dependent aggregation

For calibrated component risks `R_i ∈ [0,100]`, normalized weights `w_i > 0`, and temperature `T > 0`, investigate

`R_T = T log(Σ_i w_i exp(R_i/T))`.

This is weighted log-sum-exp. It is bounded between the weighted arithmetic mean and the maximum component. As `T → ∞`, it converges to the weighted mean. As `T → 0+`, it converges to the maximum over positive-weight components. At finite `T`, it can raise the composite above the arithmetic mean. It is not a temporal smoother.

Implementation must subtract `max(R_i)` before exponentiation and use log-sum-exp. Reject empty input, non-finite or out-of-range risks, non-positive weights, and weights that do not sum to one. A high configured temperature only approaches the mean. Document its numerical scale instead of implying that the endpoint exactly equals the mean.

The `/ssie` demonstration uses a fixed synthetic example with equal weights, arithmetic mean 40 and maximum 90. A separate chart compares a temperature aggregate with the arithmetic composite across the same synthetic scenario. Both traces use a causal EWMA. For session half-life `h`, use `α = 1 − exp(−ln(2)/h)` and `y_t = α x_t + (1−α)y_(t−1)`. Label the unit as sessions and do not bridge missing sessions. Keep the synthetic example outside SwanClock's published global score.

Study peak magnitude, threshold-crossing delay, false alarms, missed events, performance around fast reversals, missing factors and sensitivity to weights. Compare raw and smoothed signals with the fixed weighted model, equal weights, volatility and simple persistence baselines. Choose settings on training data, freeze them, then report validation and untouched test results.

## 2. Correlation spectrum

From a synchronized rolling return panel, estimate a positive-semidefinite correlation matrix `C`, calculate its non-negative eigenvalues `λ_i`, and normalize them as `p_i = λ_i / Σ_j λ_j`. Define entropy `H = −Σ_i p_i ln(p_i)` and normalized concentration `K = 100(1 − H/ln(n))`. Effective dimension is `exp(H)`.

An identity matrix has equal eigenvalues and concentration zero. A rank-one matrix has concentration 100. The result describes the concentration of variance in statistical directions. Synchronized assets can rise or fall together, so concentration has no sign and is not itself a stress score. Check it alongside market direction, realized volatility, drawdown and credit or liquidity measures. Compare with random-matrix noise filters, a largest-eigenvalue fraction, average absolute correlation and rolling volatility. Estimate uncertainty by block bootstrap and vary the asset universe, window length, sampling frequency and shrinkage method.

The live demo currently shows this measurement on simulated correlations only. The eigensolver clips small negative values caused by floating-point error after the symmetric eigendecomposition; production use requires a tested, documented PSD estimator and a missing-data policy.

## 3. Multidimensional and tensor experiments

A future panel could index asset, detector, time-scale and evidence provenance. One simple rank decomposition could be tested as a dimension-reduction baseline. A low-rank-plus-sparse model could separate persistent covariance from outlying observations. Neither representation is unique without assumptions. Fix centering, scaling, non-negativity, rank, regularization, missingness and initialization before evaluation. Compare against PCA, robust PCA and the existing correlation model. Check stability across random initialization and universes. Identify which observable, out-of-sample quantity each decomposition is meant to improve.

TensorLy can support reproducible offline experiments. Tensor decompositions remain research-only until synthetic controls recover known planted structure and point-in-time backtests demonstrate value beyond simpler matrix baselines. Do not connect prime-counting or conjecture results to returns without an explicit, falsifiable model and independent evidence.

## 4. Causal frequency analysis

Wavelets and filter banks can examine persistence across time scales. Conventional wavelet transforms may use observations on both sides of a point. For every live candidate, define a strictly one-sided update rule, boundary handling, irregular session treatment, frequency bands, normalization and latency. Verify with a perturbation test that modifying future observations never changes a past output. Compare with rolling realized volatility, EWMA volatility, change-point baselines and a random alarm. Hold the observation calendar fixed and include delayed or missing reports.

The proposed high-frequency energy share is a research statistic, not a crisis probability. Use session-scale language, account for microstructure noise at intraday frequencies, and report performance separately by sampling interval.

## 5. AI-assisted mathematical discovery

AI may draft candidate equations and tests. It should not choose production weights, rewrite the scoring model or publish an unreviewed result. Each proposal must include a plain-language target, assumptions, dimensions and units, edge cases, a numerical-stability argument, synthetic positive and negative controls, code, a frozen data manifest, baselines and a result table. A separate researcher should reproduce it. An independent challenger should search for leakage, confounding, multiple testing and simpler explanations. Lean applies only to formalized statements and depends on the reviewed theorem and assumptions encoded in the formal artifact; a checked Lean file is not an empirical validation.

Require causal alignment and a chronological split, embargo overlapping future labels, freeze the alert threshold before the test set, and preserve all unsuccessful candidate runs. Publish null and negative results. A human makes any model-promotion decision after an independent review.

## Working implementation

- `/ssie` contains a temperature slider, a causal half-life slider and a correlation-spectrum demo.
- `lib/indicators/spectral.ts` contains stable temperature aggregation, a symmetric Jacobi eigensolver for the small demonstration matrix, spectral entropy and causal EWMA.
- No SSIE output enters the SwanClock score or live alerts.
- No tensor decomposition, wavelet detector, new Marchenko–Pastur filter or mathematical proof checker is implemented.

## References

- [OpenAI mathematics repository history](https://github.com/openai/math/blob/main/history.md), an author-maintained release record.
- [Arithmetic tensor geometry](https://github.com/openai/math/blob/main/preprints/Arithmetic-tensor-geometry-December-11-2026/README.md), a preprint in that repository.
- Plerou et al., [Fine structure of spectral properties for random correlation matrices: An application to financial markets](https://doi.org/10.1103/PhysRevE.84.016113), _Physical Review E_ (2011).
- Iori and Mantegna, [A Perspective on Correlation-Based Financial Networks and Entropy Measures](https://doi.org/10.3389/fphy.2020.00323), _Frontiers in Physics_ (2020).
- Zarifian et al., [Crisis detection based on the Marčenko–Pastur law applied to the eigenvalue analysis of the empirical correlation matrix](https://doi.org/10.1007/s42521-026-00214-2), _Digital Finance_ (2026).
- [Volatility and correlation-based systemic risk measures in the US market](https://doi.org/10.1016/j.physa.2016.03.095), _Physica A_ (2016).

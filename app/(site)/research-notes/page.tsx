import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

export const metadata = {
  title: "SSIE research notes",
  description:
    "Research notes on temperature aggregation, correlation spectra, tensor methods and causal time-frequency analysis.",
};

const references = [
  [
    "OpenAI mathematics repository history",
    "https://github.com/openai/math/blob/main/history.md",
    "Author-maintained release record",
  ],
  [
    "Arithmetic tensor geometry",
    "https://github.com/openai/math/blob/main/preprints/Arithmetic-tensor-geometry-December-11-2026/README.md",
    "Repository preprint",
  ],
  [
    "Plerou et al. · random correlation matrices in financial markets",
    "https://doi.org/10.1103/PhysRevE.84.016113",
    "Physical Review E · 2011",
  ],
  [
    "Iori and Mantegna · correlation networks and entropy",
    "https://doi.org/10.3389/fphy.2020.00323",
    "Frontiers in Physics · 2020",
  ],
  [
    "Zarifian et al. · Marčenko–Pastur and crisis detection",
    "https://doi.org/10.1007/s42521-026-00214-2",
    "Digital Finance · 2026",
  ],
  [
    "Volatility and correlation based systemic risk measures in the US market",
    "https://doi.org/10.1016/j.physa.2016.03.095",
    "Physica A · 2016",
  ],
] as const;

export default function ResearchNotes() {
  return (
    <article className="prose research-notes">
      <h1>SwanClock Spectral Intelligence Engine</h1>
      <p>Research proposal · 2026-12-16 · Experimental only</p>
      <p>
        The experimental lab explores well-defined mathematical operations on
        controlled examples. It does not replace the current model or imply that
        number theory predicts financial crises.
      </p>
      <h2>Evidence and scope</h2>
      <p>
        The December 2026 arithmetic tensor geometry material is number-theory
        research. The cited repository lists manuscripts as preprints and
        reports author claims. Treat conjecture results as claims requiring
        independent review. The user-supplied note says there are varying levels
        of independent verification, but does not give a claim-by-claim source.
        No such verification is assumed here.
      </p>
      <p>
        Earlier research already examines correlation spectra and market
        structure. Results depend on the entropy definition and universe. A 2016
        study found some simple correlation and eigenvalue measures did not
        consistently track S&amp;P 500 and VIX risk. Synchronization alone can
        occur in both rallies and selloffs.
      </p>
      <h2>Temperature aggregation</h2>
      <pre>{"R_T = T log(Σᵢ wᵢ exp(Rᵢ / T))"}</pre>
      <p>
        For component risks in [0,100], positive normalized weights and T &gt;
        0, log-sum-exp stays between the weighted mean and maximum. As T
        increases without bound it tends to the weighted mean; as T approaches
        zero it tends to the maximum. Numerically subtract the maximum before
        exponentiation. Temperature aggregates across factors. It does not
        smooth across dates.
      </p>
      <p>
        The lab uses six illustrative values with equal weights, mean 40 and
        maximum 90. Its timeline compares temperature aggregation and the
        arithmetic mean using the same causal EWMA. Half-life is measured in
        observed sessions. These inputs are synthetic and kept out of the
        published index.
      </p>
      <h2>Spectral concentration</h2>
      <pre>
        {"pᵢ = λᵢ / Σⱼ λⱼ     H = −Σᵢ pᵢ ln(pᵢ)     K = 100(1 − H / ln(n))"}
      </pre>
      <p>
        For nonnegative correlation eigenvalues, equal eigenvalues give K = 0
        and a rank-one spectrum gives K = 100. Effective dimension is exp(H). K
        describes variance concentration, not danger or direction. Compare it
        with drawdown, realized volatility, credit stress, random matrix
        baselines and universe changes.
      </p>
      <h2>Experiments to consider</h2>
      <ul>
        <li>
          Freeze temperature and half-life using training data. Compare against
          the weighted score, equal weights, volatility and simple persistence.
        </li>
        <li>
          Test sensitivity to weights, missing inputs, reversals, asset
          universe, correlation window and shrinkage. Report alert delay and
          false alarms.
        </li>
        <li>
          Compare spectral entropy with the largest eigenvalue fraction, average
          absolute correlation and random matrix filtering. Use block bootstrap
          uncertainty.
        </li>
        <li>
          Explore robust low-rank-plus-sparse or tensor decomposition only after
          defining rank, scaling, missingness and uniqueness assumptions.
          Compare with PCA and robust PCA.
        </li>
        <li>
          Explore one sided wavelet filters only after a future-data
          perturbation test proves that past outputs remain unchanged. State
          boundary effects and latency.
        </li>
        <li>
          Use AI to propose equations and tests. Require source manifests,
          frozen splits, a statistical challenger, independent reproduction and
          manual promotion review.
        </li>
      </ul>
      <p>
        The mentioned 2026 Marčenko–Pastur study is identifiable as a{" "}
        <em>Digital Finance</em> paper proposing a Group Mode Ratio from
        correlation-matrix eigenvalues. It is a comparator, not evidence that
        SwanClock’s spectral concentration works. Independent replication and
        sensitivity analysis remain necessary. No tensor decomposition, wavelet
        detector or new random matrix filter is currently implemented.
      </p>
      <h2>References</h2>
      <ul>
        {references.map(([title, url, description]) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noreferrer">
              {title} <ArrowUpRight size={14} />
            </a>{" "}
            · {description}
          </li>
        ))}
      </ul>
      <p>
        <Link href="/ssie">Open the experimental lab</Link>
      </p>
    </article>
  );
}

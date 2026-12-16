"""Independent numerical reference, using NumPy linear algebra and SciPy ranks."""
import numpy as np
from scipy.stats import median_abs_deviation, percentileofscore


def robust(current, past):
    scale = 1.4826 * median_abs_deviation(past, axis=0)
    scale = np.where(scale > 0, scale, np.std(past, axis=0))
    return np.clip((current-np.median(past, axis=0))/np.where(scale > 0, scale, 1e-8), -10, 10)


def anomaly(rows):
    rows = np.asarray(rows, dtype=float)
    if len(rows) < 81 or not np.isfinite(rows[-81:]).all():
        return None
    past = rows[-81:-1]
    z = robust(rows[-1], past)
    with np.errstate(invalid='ignore'):
        base = np.nan_to_num(np.corrcoef(past[:60].T))
        corr = np.nan_to_num(np.corrcoef(rows[-20:].T))
    cov = .85 * base + .15 * np.eye(len(z))
    distance = np.sqrt(z @ np.linalg.solve(cov, z) / len(z))
    pc = 1/np.arange(1, len(z)+1)
    for _ in range(24):
        v = cov @ pc
        pc = v/np.linalg.norm(v)
    residual = np.linalg.norm(z-pc*(z@pc))/np.sqrt(len(z))
    scale = past.std(axis=0)
    scale = np.where(scale > 0, scale, 1)
    change = np.mean(abs(past[-5:].mean(axis=0)-past[:-5].mean(axis=0))/scale)
    vol = np.mean(rows[-10:].std(axis=0)/scale)
    shift = np.round(abs(corr-base)[np.triu_indices(len(z), 1)], 2).max()
    raw = distance+.45*residual+2*shift+.4*change+.5*vol
    return dict(raw=raw, matrix=corr, distance=distance, volatility=vol, z=z, shift=shift)


def score(factors, weights=(.25, .20, .20, .15, .10, .10)):
    if len(factors) != 6 or not np.isfinite(np.asarray(factors, float)).all():
        return None
    return round(float(np.dot(factors, weights)), 2)


def rank(history, x):
    return percentileofscore(history[-252:], x, kind="mean")

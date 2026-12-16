"""Shadow evaluations. Input is a timestamped feature release ledger, never future labels."""
import json
from pathlib import Path
import numpy as np
import pandas as pd

FACTORS = ['market','news','cross','tech','geopolitics','liquidity']
WEIGHTS = np.array([.25,.20,.20,.15,.10,.10])
THRESHOLD = 60


def assemble(releases, decisions):
    """Align exact session keys. Do not carry features over a missing session."""
    releases = releases.copy()
    for col in ['session', 'available']:
        releases[col] = pd.to_datetime(releases[col], utc=True)
    forbidden = (releases.available < releases.session) | ~releases.value.between(0, 100)
    if forbidden.any() or releases.duplicated(['session','signal','available']).any():
        raise ValueError('Invalid release ledger')
    rows = []
    for session, deadline in decisions:
        session, deadline = pd.to_datetime([session, deadline], utc=True)
        if session > deadline:
            raise ValueError('Decision precedes session')
        known = releases[(releases.available <= deadline) & (releases.session == session)]
        latest = known.sort_values('available').drop_duplicates('signal', keep='last')
        rows.append({'time':deadline, **dict(zip(latest.signal, latest.value))})
    data = pd.DataFrame(rows).set_index('time')
    if not data.index.is_monotonic_increasing or not data.index.is_unique:
        raise ValueError('Decisions out of order')
    return data.reindex(columns=FACTORS+['vix','financial_stress','volatility','ai_review'])


def candidates(frame):
    x = frame[FACTORS]
    out = pd.DataFrame(index=x.index)
    out['weighted'] = x @ WEIGHTS
    out['equal'] = x @ np.full(6, 1/6)
    for idx,name in enumerate(FACTORS):
        neutral=x.copy()
        neutral[name]=50
        out['neutral_'+name]=neutral@WEIGHTS
        w=WEIGHTS.copy()
        w[idx]*=1.25
        out['tilt_'+name]=x@(w/w.sum())
    for name in ['vix','volatility','financial_stress']:
        if name in frame:
            out[name]=frame[name]
    if 'ai_review' in frame:
        # Only a previously archived binary human-confirmed review flag may gate alerts.
        flag=frame.ai_review.where(frame.ai_review.isin([0,1]))
        out['review_gate']=out.weighted*flag
    return out


def evaluate(frame, labels, train_end, validation_end):
    """Future event labels are joined only after features and shadow scores are frozen."""
    scores=candidates(frame)
    scores['naive'] = 0
    labels=labels.reindex(frame.index)
    left, middle=pd.to_datetime([train_end,validation_end],utc=True)
    if left>=middle:
        raise ValueError('Invalid chronological split')
    result={}
    for split,mask,stop in [
        ('train',frame.index<left,left),
        ('validation',(frame.index>=left)&(frame.index<middle),middle),
        ('test',frame.index>=middle,pd.Timestamp.max.tz_localize('UTC'))]:
        eligible=mask & (labels.end<stop) & (labels.end>frame.index) & labels.event.isin([0,1])
        result[split]={}
        for name,v in scores.items():
            keep=eligible & v.notna() & scores.weighted.notna()
            alert=v[keep]>=THRESHOLD
            event=labels.event[keep].astype(bool)
            tp=int((alert&event).sum())
            fp=int((alert&~event).sum())
            fn=int((~alert&event).sum())
            result[split][name]=dict(n=int(keep.sum()),tp=tp,fp=fp,fn=fn,
                precision=tp/(tp+fp) if tp+fp else None,recall=tp/(tp+fn) if tp+fn else None)
    return result


def simulation_check():
    series=json.loads(Path('lib/data/scenario.json').read_text())['series']
    frame=pd.DataFrame([p['factors'] for p in series],columns=FACTORS)
    out=candidates(frame)
    np.testing.assert_allclose(out.weighted,[p['score'] for p in series],atol=.00501,rtol=0)
    diff=out.sub(out.weighted,axis=0).abs().mean().round(3)
    damaged=frame.copy()
    damaged.loc[::10,'news']=np.nan
    summary=dict(mode='simulated',sessions=len(series),mean_absolute_point_change=diff.to_dict(),
                 missing_news_suppressed=int(candidates(damaged).weighted.isna().sum()))
    Path('research/sensitivity.json').write_text(json.dumps(summary,indent=2))
    print(summary)


if __name__ == '__main__':
    simulation_check()

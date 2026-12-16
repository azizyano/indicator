"""Run from project root. No network during evaluation."""
from pathlib import Path
import hashlib
import json
import xml.etree.ElementTree as ET
import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest
from reference import anomaly, rank


def panel():
    data, manifest = [], {}
    for year in range(2007, 2027):
        raw = Path(f".local/y{year}.xml").read_bytes()
        manifest[str(year)] = hashlib.sha256(raw).hexdigest()
        for row in ET.fromstring(raw).iterfind(".//{*}properties"):
            fields = {tag.tag.split('}')[-1]: tag.text for tag in row}
            data.append([fields['NEW_DATE'][:10]]+[fields.get(f'BC_{n}YEAR') for n in (2,5,10,30)])
    df = pd.DataFrame(data, columns=['date','2Y','5Y','10Y','30Y']).set_index("date").astype(float)
    df = df.dropna().sort_index()
    df.index = pd.to_datetime(df.index)
    assert df.index.is_unique
    return df, manifest


def vintages(rows, cutoff):
    """One most recent known revision per observation and asset."""
    eligible = rows[(rows.available <= cutoff) & (rows.observed <= cutoff)]
    return eligible.sort_values('available').drop_duplicates(['asset','observed'], keep='last')


def rolling(a):
    a = np.asarray(a)
    out = []
    for i,v in enumerate(a):
        ref = a[max(0,i-252):i]
        ref = ref[np.isfinite(ref)]
        out.append(rank(ref,v) if len(ref)>=60 and np.isfinite(v) else np.nan)
    return np.array(out)


def stats(frame, signal):
    pred, truth = frame[signal]>=90, frame.large
    tp, fp, fn = int((pred&truth).sum()), int((pred&~truth).sum()),int((~pred&truth).sum())
    def pct(a,b):
        return round(100*a/b,2) if b else None
    return dict(n=len(pred),tp=tp,fp=fp,fn=fn,precision=pct(tp,tp+fp),recall=pct(tp,tp+fn),
                falseRate=pct(fp,int((~truth).sum())),missRate=pct(fn,int(truth.sum())),
                lead=float(frame.loc[pred&truth,'lead'].median()) if tp else None)


def run():
    df, manifest = panel()
    delta = df.diff()*100
    gaps = df.index.to_series().diff().dt.days > 5
    delta.loc[gaps]=np.nan
    def distance(x):
        out = [np.nan]*81
        for i in range(81,len(x)):
            a = anomaly(x[i-80:i+1])
            out.append(a['raw'] if a else np.nan)
        return rolling(out)
    data=pd.DataFrame(index=df.index)
    data['rates']=distance(delta.values)
    data['no5Y']=distance(delta.drop(columns='5Y').values)
    data['vol']=rolling(delta['10Y'].rolling(20).std())
    data['mean']=rolling((df['10Y']-df['10Y'].rolling(20).mean()).abs())
    data['equal']=(data.rates+data.vol)/2
    data['tilted']=data.rates*.75+data.vol*.25
    data['random']=100*np.random.default_rng(41).random(len(df))
    data['forest']=np.nan
    for year in range(2009,2027):
        past=delta[delta.index.year<year].dropna().tail(504)
        now=delta[delta.index.year==year].dropna()
        if now.empty: continue
        forest=IsolationForest(random_state=41,n_estimators=64).fit(past)
        data.loc[now.index,'forest']=-forest.score_samples(now)
    data.forest=rolling(data.forest)
    models=list(data.columns)
    y=df['10Y']
    changes=pd.concat([(y.shift(-j)-y).abs()*100 for j in range(1,6)],axis=1)
    data['large']=changes.iloc[:,-1].round(6)>=20
    data['lead']=np.argmax(changes.round(6).values>=20,axis=1)+1
    data.loc[gaps.rolling(5).max().shift(-5).fillna(1)>0,'rates']=np.nan
    sets={'train':('2007','2016'),'validation':('2017','2019'),'test':('2020','2026'),
          '2008':('2008','2008'),'Quiet 2017':('2017','2017'),'COVID':('2020-02','2020-04'),
          'Recovery':('2020-05','2020-12'),'2022':('2022','2022'),'FTX window':('2022-11','2022-11'),
          'Banking':('2023-03','2023-03')}
    summary={}
    for name,(a,b) in sets.items():
        block=data.loc[a:b].iloc[:-5].dropna()
        summary[name]={model:stats(block,model) for model in models}
    Path('research/manifest.json').write_text(json.dumps(manifest,indent=2))
    Path('research/results.json').write_text(json.dumps(summary,indent=2))
    keep = data[['rates','vol','mean','large']].dropna().copy()
    keep.index=keep.index.strftime('%Y-%m-%d')
    keep['large']=keep.large.astype(int)
    Path('lib/data/rates.json').write_text(keep.round(1).reset_index().to_json(orient='values'))
    print(json.dumps(summary['test'],indent=2))


if __name__ == '__main__':
    run()

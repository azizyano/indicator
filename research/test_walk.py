import pandas as pd
from walk_forward import FACTORS,assemble,evaluate,candidates

def test_late_revisions_and_split_purge():
    times=pd.date_range('2020-01-01',periods=9,tz='UTC')
    ledger=pd.DataFrame([dict(session=t,available=t,signal=k,value=65) for t in times for k in FACTORS])
    late=pd.DataFrame([dict(session=times[0],available=times[1],signal='market',value=0)])
    data=assemble(pd.concat([ledger,late]),zip(times,times))
    assert data.market.iloc[0]==65
    data.loc[times[1],'news']=float('nan')
    assert pd.isna(candidates(data).weighted.iloc[1])
    labels=pd.DataFrame(dict(event=[1]*9,end=times+pd.Timedelta('1d')),index=times)
    r=evaluate(data,labels,times[3],times[6])
    assert r['train']['weighted']['n']==1
    assert r['validation']['weighted']['n']==2
    assert r['test']['review_gate']['n']==0
    assert r['test']['weighted']['tp']==3

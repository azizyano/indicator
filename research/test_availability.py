import pandas as pd
from study import vintages

def test_revisions():
    rows=pd.DataFrame(dict(observed=[1,1,4],available=[2,5,5],asset=['X']*3,value=[0,8,7]))
    assert vintages(rows,1).empty
    assert vintages(rows,4).value.tolist()==[0]
    assert vintages(rows,5).value.tolist()==[8,7]

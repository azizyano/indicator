import json
from pathlib import Path
import numpy as np
from reference import anomaly, robust, score, rank

def test_reference():
    fixture = json.loads((Path(__file__).parents[1]/'tests/reference.json').read_text())
    m = anomaly(100*np.diff(np.log(fixture['prices']), axis=0))
    np.testing.assert_allclose(m['matrix'], fixture['matrix'], atol=.00501)
    assert m['shift'] == fixture['last']['shift']['shift']
    v = 25 + 25*max(0,m['volatility']-1) - 12*np.mean(m['z'][:2])+5*m['distance']
    assert round(np.clip(v,0,100),2) == fixture['last']['factors'][0]
    assert abs(score(fixture['last']['factors'])-fixture['last']['score']) < .011

def test_boundaries():
    assert score([0]*6)==0 and score([100]*6)==100
    assert score([1]*5+[None]) is None
    assert rank([1,2,3],2)==50
    assert anomaly(np.ones((80,3))) is None
    assert np.isfinite(anomaly(np.ones((81,3)))['raw'])
    assert robust(99,np.arange(10))==10

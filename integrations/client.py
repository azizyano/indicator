import json
import sys
from urllib.request import urlopen

with urlopen(sys.argv[1].rstrip('/')+'/api/v1/indicators/latest',timeout=10) as response:
    point=json.load(response)['data']
    print(point['mode'],point['freshness'],point['score'],point['classification'])

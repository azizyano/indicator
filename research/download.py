from pathlib import Path
from urllib.request import urlopen
from time import sleep
Path('.local').mkdir(exist_ok=True)
for year in range(2007, 2027):
    target=Path(f'.local/y{year}.xml')
    if not target.exists():
        with urlopen('https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value='+str(year),timeout=30) as r:
            target.write_bytes(r.read())
        sleep(2)

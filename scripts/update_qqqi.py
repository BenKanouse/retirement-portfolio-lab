"""Refresh QQQI monthly return and payout fields using Yahoo closes and official NEOS distribution history.
Inputs: Yahoo chart JSON as first argument, dist/data.js as second. Last complete month 2026-11.
NEOS source: https://neosfunds.com/qqqi/ (distribution table, accessed 2026-12-20).
No synthetic QQQI history or monthly averaged portfolio return is generated.
"""
import json, sys, datetime as dt
from pathlib import Path
src, dest = map(Path,sys.argv[1:])
data=dest.read_text()
prefix='window.DATA='
end=data.index(';window.PRECOMPUTED=')
rows=json.loads(data[len(prefix):end])
j=json.loads(src.read_text())['chart']['result'][0]
close={}
for t,c in zip(j['timestamp'],j['indicators']['quote'][0]['close']):
    if c is not None: close[dt.datetime.fromtimestamp(t,dt.timezone.utc).strftime('%Y-%m')]=c
# Exact distribution per share from issuer's published history, by ex-date month
payouts={}
for year,initial,values in [(2024,2,[.5939,.6045,.5867,.6129,.6233,.6186,.6443,.6022,.6098,.6116,.6216]),(2025,1,[.6241,.6138,.5867,.5309,.6374,.6282,.6366,.6285,.6411,.6445,.6304,.6413]),(2026,1,[.6359,.6140,.6089,.6297,.6589,.6572,.6346,.6518,.6339,.6343,.5838])]:
    for i,val in enumerate(values,initial):
        payouts[f'{year}-{i:02d}']=val
count=0
for r in rows:
    month=r['month']
    r['qqqi_price']=None; r['qqqi_dividend']=None
    if month not in payouts: continue
    y,m=map(int,month.split('-'))
    prior=f'{y-1}-12' if m==1 else f'{y}-{m-1:02d}'
    start,finish=close[prior],close[month]
    r['qqqi_price']=finish
    r['qqqi_dividend']=payouts[month]
    r['qqqi_dist']=payouts[month]/start
    # Cash ledger uses this simple holding-period total return, not an adjusted-close return
    # plus a dividend; therefore cash paid out is subtracted exactly once.
    r['qqqi']=(finish-start+payouts[month])/start
    count+=1
assert count==34
dest.write_text(prefix+json.dumps(rows,separators=(',',':'))+data[end:])
print(f'Updated {count} months of exact issuer distributions and observed month-end prices.')

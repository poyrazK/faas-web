import csv, hashlib, io, json, os, sqlite3, tempfile, urllib.request
from pathlib import Path
from urllib.parse import urlsplit

ROWS = [(1, 'ready'), (2, 'done')]
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self, *args, **kwargs):
  return None

def outputs(root):
 csvbuf=io.StringIO(newline='')
 writer=csv.writer(csvbuf,lineterminator='\n')
 writer.writerow(('id','status'));writer.writerows(ROWS)
 db=root/'report.sqlite'
 with sqlite3.connect(db) as conn:
  conn.execute('PRAGMA page_size=4096')
  conn.execute('CREATE TABLE report (id INTEGER PRIMARY KEY, status TEXT NOT NULL)')
  conn.executemany('INSERT INTO report VALUES (?, ?)',ROWS)
 return {'report.json':b'{"rows":2,"status":"ok"}\n','report.csv':csvbuf.getvalue().encode(),db.name:db.read_bytes()}

def main():
 with tempfile.TemporaryDirectory() as temp:
  files=outputs(Path(temp)); manifest=[]
  destinations=json.loads(os.environ['REPORT_UPLOADS'])
  if set(destinations)!=set(files): raise SystemExit('Output name mismatch')
  opener=urllib.request.build_opener(NoRedirect())
  for name,data in files.items():
   upload=destinations[name]; url=upload['url']; p=urlsplit(url)
   if p.scheme!='https' or not p.hostname or p.username or p.password or p.fragment:
    raise SystemExit('Invalid signed output URL')
   headers=dict(upload['headers'])
   if any(k.lower() in {'authorization','cookie','proxy-authorization'} for k in headers):
    raise SystemExit('Unexpected upload authorization header')
   try:
    with opener.open(urllib.request.Request(url,data=data,headers=headers,method='PUT'),timeout=18) as response:
     if not 200<=response.status<300: raise RuntimeError('Unexpected upload response')
   except urllib.error.HTTPError as err:
    raise SystemExit(f'Upload {name} failed with HTTP {err.code}') from None
   except Exception:
    raise SystemExit(f'Upload {name} did not complete') from None
   manifest.append({'name':name,'uri':upload['uri'],'size_bytes':len(data),'sha256':'sha256:'+hashlib.sha256(data).hexdigest()})
  dest=Path(os.environ['GREGALE_OUTPUT_MANIFEST_PATH'])
  temp_file=dest.with_name(dest.name+'.tmp')
  temp_file.write_text(json.dumps({'version':1,'artifacts':manifest}),encoding='utf-8')
  os.replace(temp_file,dest)
if __name__=='__main__':
 main()

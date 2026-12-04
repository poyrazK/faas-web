import os,json,subprocess,time,uuid,base64,hashlib,re,tempfile,urllib.request,urllib.error,pathlib
from urllib.parse import quote,urlparse
token=os.environ.get('GREGALE_TOKEN')
if not token: raise SystemExit('Set GREGALE_TOKEN for the disposable test workspace.')
base='https://api.gregale.dev'
root=pathlib.Path(__file__).resolve().parent
ref='mcr.microsoft.com/playwright@sha256:ee15712262f017b8157421b212b12099146645f44b1bc5c0514cbbe6a229b1d0'
slug='dot-playwright-'+uuid.uuid4().hex[:12]
job=slug
bucket='playwright-proof'
cli=['gregale','--non-interactive','--json']
app_id=bucket_id=job_id=run_id=None
tmp=pathlib.Path(tempfile.mkdtemp(prefix='gregale-playwright-receipt-'))
def log(*msg): print(*msg,flush=True)
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*a,**k): return None
opener=urllib.request.build_opener(NoRedirect())
def call(method,path,body=None):
 h={'Authorization':'Bearer '+token}
 if body is not None:h['Content-Type']='application/json'
 if method=='POST':h['Idempotency-Key']=uuid.uuid4().hex
 req=urllib.request.Request(base+path,headers=h,method=method,data=json.dumps(body).encode() if body is not None else None)
 try:
  with opener.open(req,timeout=30) as res:
   rb=res.read();return res.status,json.loads(rb) if rb else {}
 except urllib.error.HTTPError as e:
  try: return e.code,json.load(e)
  except Exception: return e.code,{}
def require(method,path,body=None,codes=(200,)):
 c,x=call(method,path,body)
 if c not in codes: raise RuntimeError(f'{method} {path} HTTP {c}: '+str(x.get('code') if isinstance(x,dict) else 'invalid body'))
 return x
def runcli(*args,timeout=100):
 p=subprocess.run([*cli,*args],env={**os.environ,'GREGALE_API_URL':base},stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,timeout=timeout)
 if p.returncode:
  # The sign/download commands may refer to private URLs. Never log raw output.
  try: err=json.loads(p.stderr.strip().splitlines()[-1]).get('code','CLI failure')
  except Exception: err='CLI failure'
  raise RuntimeError('CLI '+str(args[:2])+' exit '+str(p.returncode)+' '+err)
 return json.loads(p.stdout)
try:
 assert call('GET','/v1/jobs/'+job)[0]==404 and call('GET','/v1/apps/'+slug)[0]==404,'fresh names not confirmed'
 blocks=[]
 for name in ('package.json','package-lock.json','render.mjs'):
  encoded=base64.b64encode((root/name).read_bytes()).decode()
  blocks.append("printf %s '"+encoded+"' | base64 -d > "+name)
 command='set -eu; umask 077; cd "$(mktemp -d)"; '+ '; '.join(blocks) + '; export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1; npm ci --ignore-scripts --no-audit --no-fund --loglevel=error; exec node render.mjs'
 j=require('POST','/v1/jobs',{'name':job,'kind':'batch','image_ref':ref,'command':['/bin/sh','-c',command],'ram_mb':1024,'task_timeout_sec':150,'max_parallelism':1},(200,201,202))
 assert j['name']==job; job_id=j['id']; log('created isolated Job',job,job_id,j.get('image_materialization_status'))
 a=require('POST','/v1/apps',{'slug':slug,'type':'app','visibility':'internal'},(201,))
 assert a['slug']==slug; app_id=a['id']; log('created internal storage owner',app_id)
 b=require('POST',f'/v1/apps/{slug}/buckets',{'name':bucket,'public':False},(200,201,202))
 b=b.get('bucket',b); bucket_id=b['id']; assert b.get('name')==bucket
 log('created private bucket',bucket_id,b.get('status'))
 for attempts in range(24):
  j=require('GET','/v1/jobs/'+job)
  state=j.get('image_materialization_status')
  if state=='ready':break
  if state=='failed':
   raise RuntimeError('Pinned OCI image did not prepare; inspect the Job image status without resubmitting.')
  if attempts%3==0:log('image preparation',state)
  time.sleep(8)
 else:raise RuntimeError('pinned OCI image not ready after bounded wait')
 log('image ready',j.get('image_resolved_digest'))
 sign=runcli('bucket','sign',slug,bucket_id,'screenshot.png','--method','PUT','--expires','5m','--size-bytes','65536','--content-type','image/png')
 url=sign.get('url') or sign.get('signed_url'); parsed=urlparse(url or '')
 assert parsed.scheme=='https' and parsed.hostname and not parsed.username and not parsed.password
 headers=sign.get('headers') or {}; assert isinstance(headers,dict)
 # Deliberately limited to a disposable object, one PUT, and a short expiry.
 # Never send reusable Gregale or S3 credentials to a job.
 env={'OUTPUT_PUT_URL':url,'OUTPUT_PUT_HOST':parsed.netloc,'OUTPUT_PUT_HEADERS':json.dumps(headers),'OUTPUT_OBJECT_URI':f'obj://{app_id}/{bucket_id}/screenshot.png'}
 r=require('POST','/v1/jobs/'+job+'/runs',{'tasks':1,'parallelism':1,'retry_max':0,'task_timeout_sec':150,'env_overrides':env},(200,201,202))
 run_id=r['id']; log('dispatched one run',run_id)
 for attempts in range(28):
  run=require('GET',f'/v1/jobs/{job}/runs/{run_id}')
  status=run.get('aggregate_status')
  if status=='succeeded':break
  if status in ('failed','cancelled','dead_letter','canceled'):
   tasks=require('GET',f'/v1/jobs/{job}/runs/{run_id}/tasks')
   if isinstance(tasks,dict): tasks=tasks.get('items') or tasks.get('tasks') or []
   summary=[{k:t.get(k) for k in ('status','exit_code','error_class','error','failure_reason','last_error')} for t in tasks]
   for row in summary:
    for k,v in row.items():
     if isinstance(v,str):row[k]=re.sub(r'https?://[^ \n]+','[url redacted]',v.replace(token,'[redacted]'))[:350]
   log('terminal task summary',summary)
   raise RuntimeError('Job ended '+str(status))
  if attempts%4==0:log('job status',status)
  time.sleep(5)
 else:
  log('requesting cancellation of own timed-out drill')
  runcli('job','cancel',job,run_id,'--yes')
  raise RuntimeError('job outcome not available within bounded wait')
 tasks=require('GET',f'/v1/jobs/{job}/runs/{run_id}/tasks')
 if isinstance(tasks,dict): tasks=tasks.get('items') or tasks.get('tasks') or []
 assert len(tasks)==1 and tasks[0].get('task_index')==0 and tasks[0].get('run_id')==run_id
 art=tasks[0]['output_manifest']['artifacts'][0]
 assert art['name']=='screenshot.png' and art['uri']==env['OUTPUT_OBJECT_URI'] and art['size_bytes']==65536
 dest=tmp/'screenshot.png'
 receipt=runcli('job','artifact','download',job,run_id,'0','screenshot.png','--out',str(dest))
 data=dest.read_bytes()
 actual='sha256:'+hashlib.sha256(data).hexdigest()
 assert len(data)==65536 and actual==art['sha256'] and data[:8]==bytes.fromhex('89504e470d0a1a0a')
 assert int.from_bytes(data[16:20],'big')==640 and int.from_bytes(data[20:24],'big')==360
 assert receipt.get('run_id')==run_id
 log('PASS exact job PNG',run_id,len(data),actual,'saved',dest)
finally:
 if job_id:
  if run_id:
   try:
    c,run=call('GET',f'/v1/jobs/{job}/runs/{run_id}')
    if c==200 and run.get('job_id')==job_id and run.get('aggregate_status') in ('queued','running'):
     runcli('job','cancel',job,run_id,'--yes');log('cancelled own unfinished run')
   except Exception as e:log('could not confirm cancellation:',type(e).__name__)
  c,j=call('GET','/v1/jobs/'+job)
  if c==200 and j.get('id')==job_id:
   c,_=call('DELETE','/v1/jobs/'+job); log('job deletion HTTP',c,'lookup',call('GET','/v1/jobs/'+job)[0])
  else: log('job cleanup identity not verified HTTP',c)
 if app_id:
  c,a=call('GET','/v1/apps/'+slug)
  if c==200 and a.get('id')==app_id:
   if bucket_id:
    c,_=call('DELETE',f'/v1/apps/{slug}/buckets/{bucket_id}/objects?key=screenshot.png'); log('own object cleanup HTTP',c)
    try: runcli('bucket','delete',slug,bucket_id,'--yes'); log('deleted private bucket')
    except Exception as e: log('bucket cleanup requires check:',str(e))
   try:runcli('app','delete',slug,'--yes');log('app cleanup lookup',call('GET','/v1/apps/'+slug)[0])
   except Exception as e:log('app cleanup requires check:',str(e))
  else:log('app cleanup identity not verified HTTP',c)

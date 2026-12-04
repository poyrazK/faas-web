import os,json,subprocess,time,uuid,base64,hashlib,tempfile,urllib.request,urllib.error,pathlib,http.client
from urllib.parse import urlparse
token=os.environ.get('GREGALE_TOKEN')
base='https://api.gregale.dev'
root=pathlib.Path(__file__).resolve().parent
ref='mcr.microsoft.com/playwright@sha256:ee15712262f017b8157421b212b12099146645f44b1bc5c0514cbbe6a229b1d0'
slug='dot-playwright-'+uuid.uuid4().hex[:12]
job=slug
bucket='playwright-proof'
cli=['gregale','--non-interactive','--json']
QUEUE_SECONDS = 75
TASK_SECONDS = 150
PUT_SECONDS = 300
PUT_RESERVE = 20
FINAL_READ_SECONDS = 3
TERMINAL_FAILURES = {'failed', 'cancelled', 'dead_letter', 'canceled'}
def log(*msg): print(*msg,flush=True)
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*a,**k): return None
opener=urllib.request.build_opener(NoRedirect())
def call(method,path,body=None,*,timeout=30,idempotency_key=None):
 h={'Authorization':'Bearer '+token}
 if body is not None:h['Content-Type']='application/json'
 if method=='POST':h['Idempotency-Key']=idempotency_key or uuid.uuid4().hex
 req=urllib.request.Request(base+path,headers=h,method=method,data=json.dumps(body).encode() if body is not None else None)
 try:
  with opener.open(req,timeout=timeout) as res:
   rb=res.read();return res.status,json.loads(rb) if rb else {}
 except urllib.error.HTTPError as e:
  try: return e.code,json.load(e)
  except Exception: return e.code,{}
def require(method,path,body=None,codes=(200,),*,timeout=30):
 c,x=call(method,path,body,timeout=timeout)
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
def check(condition, message):
 if not condition:
  raise RuntimeError(message)

def checked_id(value, label):
 try:
  check(isinstance(value, str) and str(uuid.UUID(value)) == value, f'Invalid {label} UUID.')
 except ValueError:
  raise RuntimeError(f'Invalid {label} UUID.') from None
 return value

class CreateReceipt:
 def __init__(self, directory):
  self.path = directory/'create-receipt.json'
  self.operations = {}

 def save(self):
  # Atomically replace within the private receipt directory. Only metadata
  # is written here, never the credential, request body or signed PUT URL.
  with tempfile.NamedTemporaryFile(mode='w', dir=self.path.parent, delete=False) as f:
   tmp = pathlib.Path(f.name)
   try:
    json.dump(self.operations, f, indent=2)
    f.flush()
    os.fsync(f.fileno())
    os.replace(tmp, self.path)
   finally:
    tmp.unlink(missing_ok=True)

 def report_unconfirmed(self):
  for label, operation in self.operations.items():
   if operation['state'] == 'unconfirmed':
    log('create outcome unconfirmed:', label, operation['locator'], 'see', self.path)

def create(receipt, label, path, body, locator, validate, *, replay=False, now=time.monotonic):
 key = uuid.uuid4().hex
 entry = {'path': path, 'locator': locator, 'state': 'unconfirmed'}
 if replay:
  entry['idempotency_key'] = key
 receipt.operations[label] = entry
 receipt.save()
 log('create intent', label, locator, 'receipt', receipt.path)
 deadline = now() + 30
 ambiguous = False
 for attempt in range(2 if replay else 1):
  remaining = deadline - now()
  if remaining <= 0:
   break
  try:
   code, result = call('POST', path, body, timeout=min(15 if replay and attempt == 0 else 30, remaining),
                       idempotency_key=key)
  except (OSError, http.client.HTTPException, ValueError):
   ambiguous = True
   continue
  if code == 201:
   resource_id = validate(result)
   entry.update(state='confirmed', id=resource_id)
   return resource_id, result
  if code >= 500 or code == 408:
   ambiguous = True
   continue
  if 400 <= code < 500 and not ambiguous:
   entry.update(state='rejected', http_status=code)
  raise RuntimeError(f'{label} create returned HTTP {code}; see {receipt.path}')
 raise RuntimeError(f'{label} create response was lost or uncertain; see {receipt.path}')

def wait_for_run(read_run, submitted_at, put_deadline, *, now=time.monotonic, sleep=time.sleep):
 # Use a final short read at the phase boundary so the last sleep cannot
 # hide a transition. The PUT cutoff has a separate read-only grace window;
 # it never grants extra time for a queued or running task.
 queue_deadline = submitted_at + QUEUE_SECONDS
 execution_deadline = None
 while True:
  stage_deadline = execution_deadline if execution_deadline is not None else queue_deadline
  deadline = min(stage_deadline, put_deadline)
  remaining = deadline - now()
  at_boundary = remaining <= 0
  timeout = min(remaining, 30) if not at_boundary else FINAL_READ_SECONDS
  run = read_run(timeout)
  observed = now()
  status = run.get('aggregate_status')
  if status == 'succeeded' or status in TERMINAL_FAILURES:
   return status
  check(status in ('queued', 'running'), 'Unexpected Job run state.')
  if observed >= put_deadline:
   raise RuntimeError('Signed upload window exhausted before completion.')
  if status == 'running' and execution_deadline is None:
   execution_deadline = observed + TASK_SECONDS
  elif at_boundary or observed >= deadline:
   raise RuntimeError('Job execution deadline exceeded.' if execution_deadline is not None else 'Job queue deadline exceeded.')
  deadline = min(execution_deadline if execution_deadline is not None else queue_deadline, put_deadline)
  sleep(min(5, max(0, deadline - now())))

def task_artifact(tasks, run_id, object_uri):
 if isinstance(tasks, dict):
  tasks = tasks.get('items') or tasks.get('tasks') or []
 check(isinstance(tasks, list) and len(tasks) == 1, 'Expected one task in the requested run.')
 task = tasks[0]
 check(task.get('task_index') == 0 and task.get('run_id') == run_id and task.get('status') == 'succeeded',
       'Task identity or status does not match the requested successful run.')
 items = (task.get('output_manifest') or {}).get('artifacts')
 check(isinstance(items, list) and len(items) == 1, 'Expected one artifact in the task manifest.')
 art = items[0]
 check(art.get('name') == 'screenshot.png' and art.get('uri') == object_uri and art.get('size_bytes') == 65536,
       'Unexpected artifact name, storage location or manifest size.')
 return art

def check_png(data, art, receipt, run_id):
 actual = 'sha256:' + hashlib.sha256(data).hexdigest()
 check(len(data) == 65536 and actual == art.get('sha256'), 'Downloaded file size or checksum mismatch.')
 check(data[:8] == bytes.fromhex('89504e470d0a1a0a') and data[12:16] == b'IHDR' and
       int.from_bytes(data[16:20], 'big') == 640 and int.from_bytes(data[20:24], 'big') == 360,
       'Downloaded file is not the expected 640 x 360 PNG.')
 check(receipt.get('run_id') == run_id and receipt.get('task_index') == 0 and receipt.get('artifact') == 'screenshot.png',
       'Download receipt identity mismatch.')
 return actual

def cleanup(job_id, run_id, app_id, bucket_id):
 failures = []
 def attempt(label, resource, action):
  try:
   action()
  except Exception as e:
   failures.append((label, resource))
   # Do not expose request data or signed URLs in exception messages.
   log('cleanup unconfirmed:', label, resource, type(e).__name__)

 def verify_owner(path, expected_id):
  code, resource = call('GET', path)
  if code == 404:
   return False
  check(code == 200 and resource.get('id') == expected_id, 'Cleanup identity mismatch.')
  return True

 def delete_if_owned(path, expected_id):
  if verify_owner(path, expected_id):
   require('DELETE', path, codes=(204, 404))
   check(call('GET', path)[0] == 404, 'Deletion not confirmed.')

 def cancel():
  path = f'/v1/jobs/{job}/runs/{run_id}'
  code, run = call('GET', path)
  if code == 404:
   return
  check(code == 200 and run.get('id') == run_id and run.get('job_id') == job_id, 'Run cleanup identity mismatch.')
  status = run.get('aggregate_status')
  if status in ('queued', 'running'):
   cancelled = require('POST', path+'/cancel', codes=(200,)).get('run') or {}
   check(cancelled.get('id') == run_id and cancelled.get('job_id') == job_id and
         cancelled.get('aggregate_status') in (TERMINAL_FAILURES | {'succeeded'}),
         'Run cancellation not confirmed.')
  else:
   check(status in (TERMINAL_FAILURES | {'succeeded'}), 'Unknown state during run cleanup.')

 job_path = '/v1/jobs/'+job
 app_path = '/v1/apps/'+slug
 bucket_path = f'{app_path}/buckets/{bucket_id}'
 if job_id and run_id:
  attempt('run', run_id, cancel)
 if job_id:
  attempt('Job', job_id, lambda: delete_if_owned(job_path, job_id))
 if app_id and bucket_id:
  def delete_storage(suffix, codes):
   if verify_owner(app_path, app_id):
    require('DELETE', bucket_path+suffix, codes=codes)
  attempt('object in bucket', bucket_id, lambda: delete_storage('/objects?key=screenshot.png', (204, 404)))
  attempt('bucket', bucket_id, lambda: delete_storage('', (204, 404)))
 if app_id:
  attempt('app', app_id, lambda: delete_if_owned(app_path, app_id))
 return failures

def main():
 if not token:
  raise SystemExit('Set GREGALE_TOKEN for the disposable test workspace.')
 app_id = bucket_id = job_id = run_id = None
 run_status = None
 png_verified = False
 tmp=pathlib.Path(tempfile.mkdtemp(prefix='gregale-playwright-receipt-'))
 receipt=CreateReceipt(tmp)
 try:
  check(call('GET','/v1/jobs/'+job)[0]==404 and call('GET','/v1/apps/'+slug)[0]==404, 'Fresh names not confirmed.')
  blocks=[]
  for name in ('package.json','package-lock.json','render.mjs'):
   encoded=base64.b64encode((root/name).read_bytes()).decode()
   blocks.append("printf %s '"+encoded+"' | base64 -d > "+name)
  command='set -eu; umask 077; cd "$(mktemp -d)"; '+ '; '.join(blocks) + '; export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1; npm ci --ignore-scripts --no-audit --no-fund --loglevel=error; exec node render.mjs'
  def identify(resource, name_field, expected_name, label):
   check(isinstance(resource, dict) and resource.get(name_field) == expected_name,
         f'Created {label} name mismatch.')
   return checked_id(resource.get('id'), label)

  job_id,j=create(receipt,'Job','/v1/jobs',
      {'name':job,'kind':'batch','image_ref':ref,'command':['/bin/sh','-c',command],
       'ram_mb':1024,'task_timeout_sec':TASK_SECONDS,'max_parallelism':1}, {'name':job},
      lambda value: identify(value,'name',job,'Job'), replay=True)
  receipt.save()
  log('created isolated Job',job,job_id,j.get('image_materialization_status'))
  app_id,_=create(receipt,'app','/v1/apps',{'slug':slug,'type':'app','visibility':'internal'},
      {'slug':slug},lambda value: identify(value,'slug',slug,'app'), replay=True)
  receipt.save()
  log('created internal storage owner',app_id)
  def identify_bucket(value):
   return identify(value.get('bucket',value),'name',bucket,'bucket')
  bucket_id,b=create(receipt,'bucket',f'/v1/apps/{slug}/buckets',{'name':bucket,'public':False},
      {'app_slug':slug,'app_id':app_id,'name':bucket},identify_bucket)
  receipt.save()
  log('created private bucket',bucket_id,b.get('bucket',b).get('status'))
  for attempts in range(24):
   j=require('GET','/v1/jobs/'+job)
   check(j.get('id') == job_id, 'Image status did not belong to the created Job.')
   state=j.get('image_materialization_status')
   if state=='ready':
    break
   if state=='failed':
    raise RuntimeError('Pinned OCI image did not prepare; inspect the Job image status without resubmitting.')
   if attempts%3==0:
    log('image preparation',state)
   time.sleep(8)
  else:
   raise RuntimeError('Pinned OCI image not ready after bounded wait.')
  log('image ready',j.get('image_resolved_digest'))
  put_deadline = time.monotonic() + PUT_SECONDS - PUT_RESERVE
  sign=runcli('bucket','sign',slug,bucket_id,'screenshot.png','--method','PUT','--expires','5m','--size-bytes','65536','--content-type','image/png')
  url=sign.get('url') or sign.get('signed_url')
  parsed=urlparse(url or '')
  check(parsed.scheme == 'https' and parsed.hostname and not parsed.username and not parsed.password,
        'Signing response did not contain an HTTPS upload URL.')
  headers=sign.get('headers') or {}
  check(isinstance(headers,dict), 'Signing response has invalid headers.')
  # Do not dispatch if signing has already consumed too much of the PUT window.
  # Allow 30s for the submission request plus one polling interval of slack.
  check(put_deadline-time.monotonic() >= QUEUE_SECONDS + TASK_SECONDS + 30 + 5,
        'Not enough signed upload time left to dispatch safely.')
  env={'OUTPUT_PUT_URL':url,'OUTPUT_PUT_HOST':parsed.netloc,'OUTPUT_PUT_HEADERS':json.dumps(headers),'OUTPUT_OBJECT_URI':f'obj://{app_id}/{bucket_id}/screenshot.png'}
  def identify_run(value):
   check(isinstance(value, dict) and value.get('job_id') == job_id, 'Created run belongs to a different Job.')
   return checked_id(value.get('id'),'run')
  run_id,_=create(receipt,'run','/v1/jobs/'+job+'/runs',
      {'tasks':1,'parallelism':1,'retry_max':0,'task_timeout_sec':TASK_SECONDS,'env_overrides':env},
      {'job_name':job,'job_id':job_id},identify_run,replay=True)
  submitted_at=time.monotonic()
  receipt.save()
  log('dispatched one run',run_id)
  run_path=f'/v1/jobs/{job}/runs/{run_id}'

  def read_run(timeout):
   run=require('GET',run_path,timeout=timeout)
   check(run.get('id') == run_id and run.get('job_id') == job_id, 'Polled run identity mismatch.')
   return run

  run_status=wait_for_run(read_run, submitted_at, put_deadline)
  tasks=require('GET',run_path+'/tasks')
  if run_status != 'succeeded':
   if isinstance(tasks,dict):
    tasks=tasks.get('items') or tasks.get('tasks') or []
   # Structured status and exit code only; never include arbitrary task stderr.
   log('terminal task summary',[(t.get('status'),t.get('exit_code')) for t in tasks])
   raise RuntimeError('Job ended '+run_status)
  art=task_artifact(tasks,run_id,env['OUTPUT_OBJECT_URI'])
  dest=tmp/'screenshot.png'
  download_receipt=runcli('job','artifact','download',job,run_id,'0','screenshot.png','--out',str(dest),timeout=310)
  data=dest.read_bytes()
  actual=check_png(data,art,download_receipt,run_id)
  png_verified = True
  log('PASS exact job PNG',run_id,len(data),actual,'saved',dest)
 finally:
  receipt.report_unconfirmed()
  run_intent = receipt.operations.get('run')
  # After possible dispatch, keep the exact Job and its storage together
  # until we know there is no active work and no successful PNG to recover.
  # A read/upload/download error is not proof that either condition holds.
  retain = (run_intent is not None and run_intent['state'] != 'rejected'
            and not png_verified and run_status not in TERMINAL_FAILURES)
  failures = []
  if retain:
   if run_status == 'succeeded':
    reason = 'successful run; PNG download not verified'
   elif run_id is None:
    reason = 'run dispatch outcome unconfirmed'
   else:
    reason = 'run terminal outcome unconfirmed'
   run_intent['cleanup'] = {'state':'retained', 'reason':reason}
   log('retained test Job and storage:', reason, 'see', receipt.path)
   if run_id:
    log('recover exact run:', job, run_id)
   else:
    log('inspect runs for test Job before resubmitting or deleting:', job)
  else:
   failures=cleanup(job_id,run_id,app_id,bucket_id)
  if receipt.operations:
   try:
    receipt.save()
   except OSError:
    log('could not update receipt:',receipt.path)
 if failures:
  raise SystemExit('PNG verified; some test resources could not be confirmed removed.')

if __name__ == '__main__':
 main()

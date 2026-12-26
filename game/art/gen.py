"""Runs inside a windowless Blender: makes pictures through the Higgsfield add-on, with the account that is signed in there. Start it with make.sh.
   jobs.json: [{"name", "model", "params": {...}, "refs": ["/abs/path.png", ...]}]
   Prints no token, no name, no e-mail. Skips a picture that exists. A job that was submitted before an interruption is picked up again, never paid twice.
   Two limits: max_credits for this call, and TOTAL for everything in raw/ together."""
import fcntl, glob, importlib, json, os, shutil, sys, threading, time, uuid
from concurrent.futures import ThreadPoolExecutor
M = 'bl_ext.user_default.higgsfield_blender'
RAW = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'raw'); TOTAL = 400.0
jobs_file, out, cap = sys.argv[sys.argv.index('--') + 1:][:3]
cap = float(cap); os.makedirs(out, exist_ok=True)
session = importlib.import_module(M + '.fnf.session'); fj = importlib.import_module(M + '.fnf.jobs')
catalog = importlib.import_module(M + '.fnf.catalog'); media = importlib.import_module(M + '.media')
client = session.get_sdk_client(session._persisted_workspace_id())
models = catalog.fnf_image_catalog.get('models') or {}
lock = threading.Lock(); spent = [0.0]; LEDGER = os.path.join(out, 'ledger.jsonl')

def say(kind, **kw):
    with lock: print('@@' + json.dumps({'k': kind, **kw}, default=str), flush=True)
def lines(path):
    try: return [json.loads(l) for l in open(path) if l.strip()]
    except FileNotFoundError: return []
def booked(): return sum(x['credits'] for f in glob.glob(os.path.join(RAW, '**', 'ledger.jsonl'), recursive=True) for x in lines(f))

def one(job):
    name = job['name']; target = os.path.join(out, name + '.png')
    if os.path.exists(target): return say('skip', name=name)
    try:
        old = [x for x in lines(LEDGER) if x['name'] == name and x.get('id') and not x.get('dead')]
        if old: job_id, price = old[-1]['id'], 0.0
        else:
            schema = models[job['model']]['json_schema']
            prepared = fj._prepare_fnf_media_params(client, job['params'], {'image_references': job['refs']} if job.get('refs') else {}, schema, lambda *_: None)
            price = float(client.jobs.estimate_cost(job_type=job['model'], params=prepared, timeout=30).credits_)
            with lock, open(os.path.join(RAW, '.lock'), 'w') as gate:   # one gate for every process, so the total holds
                fcntl.flock(gate, fcntl.LOCK_EX)
                if spent[0] + price > cap: raise RuntimeError(f'cap of {cap} credits for this call reached')
                if booked() + price > TOTAL: raise RuntimeError(f'total cap of {TOTAL} credits reached')
                spent[0] += price
                sub = client.images.create(job_type=job['model'], params=prepared, idempotency_key=f'blender-{uuid.uuid4()}', timeout=60); job_id = str(sub.id)
                with open(LEDGER, 'a') as f: f.write(json.dumps({'name': name, 'id': job_id, 'model': job['model'], 'credits': price, 'params': job['params'], 'refs': [os.path.basename(r) for r in job.get('refs', [])]}) + '\n')
        t = time.time(); done = session._fnf_wait_for_job(client, job_id, interval=2, timeout=600)
        if not done.result_url: raise RuntimeError('no picture came back')
        path = session.download_to_file(done.result_url, suffix=media.image_result_suffix(done.result_url), asset_kind='image')
        ext = os.path.splitext(path)[1].lower(); shutil.move(path, target if ext == '.png' else os.path.join(out, name + ext))
        say('done', name=name, credits=price, seconds=round(time.time() - t), ext=ext, again=bool(old))
    except Exception as e:
        say('failed', name=name, error=f'{type(e).__name__}: {str(e)[:300]}')

with ThreadPoolExecutor(4) as pool: list(pool.map(one, json.load(open(jobs_file))))
try: left = client.account.get_balance(timeout=30).credits_
except Exception as e: left = str(e)
say('end', spent=spent[0], booked=booked(), limit=TOTAL, left=left)

"""Asks for the live Supabase details, checks them, and saves them in .env.live (never committed). Secrets are hidden and never printed."""
import getpass, json, os, re, secrets, subprocess, sys, urllib.error, urllib.parse as U, urllib.request as R
os.umask(0o077); os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
once = lambda s: s[:len(s)//2] if s and len(s) % 2 == 0 and s[:len(s)//2] == s[len(s)//2:] else s
def ask(label, good, hidden=False, hint=''):
    while True:
        v = once((getpass.getpass if hidden else input)(label).strip())
        if good(v): return v
        print('  That does not look right. ' + hint + '\n')
print('\nLOOP: CONNECT THE LIVE DATABASE\nPaste with a right-click, then press Enter. Hidden answers show nothing while you paste.\n')
POOL = r'^postgres(ql)?://postgres\.[a-z]{20}:.*@[\w.-]+\.pooler\.supabase\.com:6543/postgres'
pool = os.environ.get('POOL', '')
if not re.match(POOL, pool):
    print('0. In Supabase: Connect > Direct > Transaction pooler. Copy the address.')
    pool = ask('   Address: ', lambda v: re.match(POOL, v), hint='It starts with postgresql://postgres. and contains :6543/')
ref = re.search(r'postgres\.([a-z]{20})', pool)[1]; host = re.search(r'@([\w.-]+:6543/postgres)', pool)[1]
api = f'https://{ref}.supabase.co'
saved = open('.data/dbpw').read().strip() if os.path.exists('.data/dbpw') else ''
while True:
    print('\n1. The database password you saved when you made the project.')
    pw, saved = (saved or ask('   Password (hidden): ', lambda v: len(v) >= 6, True)), ''
    env = {**os.environ, 'DATABASE_URL': f'postgresql://postgres.{ref}:{U.quote(pw, safe="")}@{host}'}
    print('   Connecting...'); r = subprocess.run(['node', 'scripts/migrate.mjs'], env=env, capture_output=True, text=True)
    if r.returncode == 0: print('   Connected. Tables are ready.'); break
    m = re.search(r'Error: (.*)', r.stderr); print('   It did not connect: ' + (m[1].replace(pw, '***')[:160] if m else 'unknown reason') + '\n   If you lost the password: Supabase > Project Settings > Database > Reset password.')
def call(path, body=None):
    h = {'apikey': key, 'authorization': 'Bearer ' + key, 'content-type': 'application/json'}
    try: return R.urlopen(R.Request(api + path, json.dumps(body).encode() if body else None, h), timeout=30).status, ''
    except urllib.error.HTTPError as e: return e.code, e.read().decode(errors='replace')[:200]
while True:
    print('\n2. In Supabase, open Project Settings > API Keys and copy the SECRET key (starts with sb_secret_).\n   The older "service_role" key also works. Do not use the publishable or anon key.')
    key = ask('   Secret key (hidden): ', lambda v: v.startswith(('sb_secret_', 'eyJ')) and len(v) > 30, True, 'It starts with sb_secret_')
    s, m = call('/storage/v1/bucket', {'id': 'videos', 'name': 'videos', 'public': False, 'file_size_limit': 4194304, 'allowed_mime_types': ['video/webm', 'image/jpeg']})
    if s == 200 or 'already exists' in m.lower() or 'duplicate' in m.lower(): print('   Works. Private video storage is ready.'); break
    print(f'   That key was refused ({s}). Please copy the secret key again.')
print('\n3. The address of your GitHub repo, for example https://github.com/yourname/loop')
repo = ask('   Address: ', lambda v: re.match(r'^https://github\.com/[\w.-]+/[\w.-]+$', v), hint='It starts with https://github.com/')
with open(os.open('.env.live', os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), 'w') as f:
    f.write(f"DATABASE_URL={env['DATABASE_URL']}\nSUPABASE_URL={api}\nSUPABASE_SERVICE_KEY={key}\nAPP_SECRET={secrets.token_urlsafe(48)}\nQUOTA_MB=250\n")
open('.data/repo.txt', 'w').write(repo.removesuffix('.git'))
if os.path.exists('.data/dbpw'): os.remove('.data/dbpw')
print('\nALL DONE. Go back to Claude and say: connected')

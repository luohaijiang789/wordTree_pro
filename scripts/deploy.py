"""Activate a prepared release on the explicitly authorized self-hosted server.

Only installs/restarts WordTree's two units. Does not change ports 80/443,
firewall rules, database credentials, or unrelated services.
"""
from pathlib import Path
import json
import os
import pwd
import shutil
import subprocess
import sys
import time
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
RUNTIME = ROOT / '.runtime'


def run(*args):
    subprocess.run(args, cwd=ROOT, check=True)


def healthy():
    for _ in range(25):
        try:
            with urlopen('http://127.0.0.1:3000/api/v1/health/ready', timeout=3) as response:
                if response.status == 200 and json.load(response)['status'] == 'ok':
                    with urlopen('http://127.0.0.1:3000/today', timeout=5) as page:
                        if page.status == 200 and '让词汇慢慢生根'.encode() in page.read():
                            with urlopen('http://127.0.0.1:3000/api/v1/catalog/collections', timeout=5) as catalog:
                                if {item['id'] for item in json.load(catalog)['items']} == {'ielts', 'toefl', 'cs'}:
                                    complete = True
                                    for collection in ('ielts', 'toefl', 'cs'):
                                        with urlopen(f'http://127.0.0.1:3000/library/{collection}', timeout=10) as detail:
                                            body = detail.read()
                                            if detail.status != 200 or '查找词汇'.encode() not in body or '暂时无法加载内容'.encode() in body:
                                                complete = False
                                                break
                                    if complete:
                                        return True
        except (OSError, ValueError):
            pass
        time.sleep(1)
    return False


def activate(release):
    temporary = RUNTIME / 'current-next'
    temporary.unlink(missing_ok=True)
    temporary.symlink_to(release, target_is_directory=True)
    temporary.replace(RUNTIME / 'current')


def main():
    if os.getuid() == 0:
        raise SystemExit('Run as the project owner, not root. sudo is used only for units.')
    if any(char in str(ROOT) for char in (' ', '\n', '%', '"')):
        raise SystemExit('Deployment path contains unsupported systemd characters.')
    candidate = json.loads((RUNTIME / 'candidate.json').read_text())
    release = Path(candidate['release']).resolve()
    if release.parent != (RUNTIME / 'releases').resolve() or not (release / 'apps/web/server.js').is_file():
        raise SystemExit('Invalid release. Run npm run build first.')
    env = ROOT / '.env'
    if not env.is_file() or env.stat().st_mode & 0o077:
        raise SystemExit('Private .env is required with mode 600.')
    run(str(ROOT / '.venv/bin/python'), '-m', 'alembic', '-c', 'services/api/alembic.ini', 'upgrade', 'head')
    # Web receives only its own variables, never DATABASE_URL.
    (RUNTIME / 'web.env').write_text('WEB_HOST=0.0.0.0\nWEB_PORT=3000\nINTERNAL_API_URL=http://127.0.0.1:8100\n')
    (RUNTIME / 'web.env').chmod(0o600)
    user = pwd.getpwuid(os.getuid()).pw_name
    for name in ('wordtree-api', 'wordtree-web'):
        template = (ROOT / f'infra/systemd/{name}.service').read_text()
        content = template.replace('@USER@', user).replace('@ROOT@', str(ROOT)).replace('@NODE@', shutil.which('node') or '/usr/bin/node')
        rendered = RUNTIME / f'{name}.service'
        rendered.write_text(content)
        run('sudo', '-n', 'install', '-m', '644', str(rendered), f'/etc/systemd/system/{name}.service')
    previous = (RUNTIME / 'current').resolve() if (RUNTIME / 'current').exists() else None
    activate(release)
    run('sudo', '-n', 'systemctl', 'daemon-reload')
    run('sudo', '-n', 'systemctl', 'enable', 'wordtree-api', 'wordtree-web')
    run('sudo', '-n', 'systemctl', 'restart', 'wordtree-api', 'wordtree-web')
    if not healthy():
        if previous:
            activate(previous)
            run('sudo', '-n', 'systemctl', 'restart', 'wordtree-web')
        raise SystemExit('Readiness failed. Previous web release restored when available. Inspect WordTree journals; migrations are not reversed automatically.')
    if previous and previous != release:
        (RUNTIME / 'previous-release').write_text(str(previous))
    print('WordTree ready: 0.0.0.0:3000; API 127.0.0.1:8100. Units enabled for boot.')


if __name__ == '__main__':
    main()

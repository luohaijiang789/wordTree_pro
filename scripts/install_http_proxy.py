"""Install only WordTree's named Apache :80 vhost; keep other sites and :443."""
import argparse
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]


def run(*args, **kwargs):
    return subprocess.run(args, check=True, **kwargs)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host', required=True, help='Verified server hostname or public IPv4 address')
    parser.add_argument('--alias', action='append', default=[], help='Additional verified hostname/IP to retain; repeatable')
    args = parser.parse_args()
    if not all(re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9.-]{0,252}', name) for name in [args.host, *args.alias]):
        raise SystemExit('Invalid server hostname')
    modules = run('sudo', '-n', 'apache2ctl', '-M', capture_output=True, text=True).stdout
    if not all(name in modules for name in ('proxy_module', 'proxy_http_module', 'headers_module')):
        raise SystemExit('Apache proxy/proxy_http/headers modules are required; no other sites changed.')
    rendered = ROOT / '.runtime/wordtree-http.conf'
    rendered.parent.mkdir(exist_ok=True)
    rendered.write_text((ROOT / 'infra/apache/wordtree.conf').read_text().replace('@HOST@', args.host).replace('@ALIASES@', ' '.join(dict.fromkeys(args.alias))))
    available = Path('/etc/apache2/sites-available/wordtree.conf')
    previous = run('sudo', '-n', 'cat', str(available), capture_output=True).stdout if available.exists() else None
    enabled = Path('/etc/apache2/sites-enabled/wordtree.conf').is_symlink()
    run('sudo', '-n', 'install', '-m', '644', str(rendered), str(available))
    try:
        run('sudo', '-n', 'a2ensite', 'wordtree')
        run('sudo', '-n', 'apache2ctl', 'configtest')
        run('sudo', '-n', 'systemctl', 'reload', 'apache2')
    except subprocess.CalledProcessError:
        if previous is None:
            run('sudo', '-n', 'a2dissite', 'wordtree')
            run('sudo', '-n', 'rm', '-f', str(available))
        else:
            rendered.write_bytes(previous)
            run('sudo', '-n', 'install', '-m', '644', str(rendered), str(available))
            if not enabled:
                run('sudo', '-n', 'a2dissite', 'wordtree')
        raise SystemExit('WordTree HTTP configuration failed; its previous config restored. Other sites retained.')
    print(f'WordTree HTTP entry installed: http://{args.host}/ (Apache :80 -> Web :3000). Existing sites/:443 retained.')


if __name__ == '__main__':
    main()

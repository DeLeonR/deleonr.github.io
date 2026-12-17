"""Run from the site root. Only check production after Pages or on schedule."""
import os
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
from xml.etree import ElementTree

result = os.getenv('PAGES_RESULT')
if result and result != 'success':
    sys.exit(f"Pages deployment {result}. See {os.environ['GITHUB_SERVER_URL']}/{os.environ['GITHUB_REPOSITORY']}/actions")

base = 'https://dele0n.com/'
urls = set()
errors = []


class Links(HTMLParser):
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'hidden' in attrs:
            return
        for key in ('href', 'src'):
            if attrs.get(key):
                urls.add(urljoin(base, attrs[key]))
        if attrs.get('property') == 'og:image':
            urls.add(urljoin(base, attrs['content']))


for page in ('index.html', '404.html'):
    Links().feed(Path(page).read_text())
urls.update(urljoin(base, path) for path in ('', '404.html', 'robots.txt', 'sitemap.xml'))
urls.update(urljoin(base, path) for path in re.findall(r"""url\(['"]?([^'")]+)""", Path('style.css').read_text()))
urls.update(node.text for node in ElementTree.parse('sitemap.xml').findall('.//{*}loc'))

live = os.getenv('GITHUB_REPOSITORY', '').lower() == 'deleonr/deleonr.github.io' and (
    result == 'success' or os.getenv('GITHUB_EVENT_NAME') in ('schedule', 'workflow_dispatch')
)
for url in sorted(urls):
    parts = urlsplit(url)
    if parts.scheme not in ('http', 'https'):
        continue
    if parts.netloc == urlsplit(base).netloc:
        path = Path(unquote(parts.path.lstrip('/')) or 'index.html')
        if not path.is_file():
            errors.append(f'Missing file: {path}')
        if not live:
            continue
    print('Checking', url, flush=True)
    check = subprocess.run(['curl', '--proto', '=https,http', '--retry', '2',
                            '--max-time', '15', '-fsSL', '-o', os.devnull, url])
    if check.returncode:
        errors.append(f'Unreachable: {url}')
if errors:
    sys.exit('\n'.join(errors))

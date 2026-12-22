#!/usr/bin/env python3
"""Rebuild skips.json and the SKIPS line in pace.user.js from One Pace's subtitle repo.

Each subtitle file marks its chapters as `chptr` comments (Opening, Episode, Ending, Part A...).
The marks are timed to the video, so they hold for every variant and resolution of an episode.
Per episode the English file wins, then any other language, then Release/Final Subs.
An episode none of them marks is left out: the player skips nothing there.

Run: python3 skips.py
"""
import concurrent.futures
import json
import re
import urllib.parse
import urllib.request
from pathlib import Path

REPO = 'one-pace/one-pace-public-subtitles'
RAW = f'https://raw.githubusercontent.com/{REPO}/main/'
HERE = Path(__file__).parent
SKIP = re.compile(r'^(opening|intro|op|ending|ed|outro|credits|preview|next episode)\b', re.I)
CHPTR = re.compile(r'^(?:Comment|Dialogue): \d+,(\d+):(\d+):([\d.]+),[^,]*,[^,]*,chptr,(?:[^,]*,){4}\{?([^}\n]*)\}?')


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'pace-skips'}), timeout=60)


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower().replace("'", '')).strip('-')


def episode(path):
    """(key, alt, priority) for a subtitle path, or None."""
    name = path.rsplit('/', 1)[-1]
    alt = bool(re.search(r'extended|alternate', name, re.I))
    m = re.match(r'main/\d+ ([^/]+)/([\d.]+)/', path)
    if m and not m.group(1).startswith('Cover'):
        return f'{slug(m.group(1))}-{m.group(2)}', alt, 3 if name.endswith(' en.ass') else 2
    if m:  # specials: the title is the file name
        return slug(re.sub(r' (extended |alternate )?[a-z]{2}(-[0-9]+)?( [a-z]+)?\.ass$', '', name, flags=re.I)) + '-01', alt, 2
    r = re.match(r'.*\] (.+?) ([\d.]+)(?: - Extended Cut)? \[\d+p\]( Extended)?( [A-Z][^.]*)?\.ass$', name)
    return (f'{slug(r.group(1))}-{r.group(2)}', alt, 1) if r else None


def chapters(path):
    out = []
    with get(RAW + urllib.parse.quote(path)) as f:  # some files run to megabytes of typesetting: stream them
        for line in f:
            if b',chptr,' not in line:
                continue
            m = CHPTR.match(line.decode('utf-8-sig', 'replace'))
            if m:
                out.append((int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3]), m[4].strip()))
    return sorted(out, key=lambda c: c[0])  # marks can sit out of order in the file


def main():
    keys = set(re.findall(r'href="#([a-z0-9-]+-\d+(?:\.\d+)?)" class="group"', get('https://onepace.net/en/watch').read().decode()))
    tree = json.load(get(f'https://api.github.com/repos/{REPO}/git/trees/main?recursive=1'))['tree']
    # each episode's candidates are read best first until one carries chapter marks
    cands = {}
    for p in (t['path'] for t in tree if t['path'].endswith('.ass')):
        e = episode(p)
        if e and e[0] in keys:
            cands.setdefault(e[:2], []).append((e[2], p))

    def first_marked(k):
        for _, p in sorted(cands[k], reverse=True):
            ch = chapters(p)
            if ch:
                return k, ch
        return k, []

    with concurrent.futures.ThreadPoolExecutor(8) as ex:
        found = dict(ex.map(first_marked, cands))
    out = {}
    for (key, alt), ch in sorted(found.items()):
        spans = [[round(s, 1)] + ([round(ch[i + 1][0], 1)] if i + 1 < len(ch) else [])
                 for i, (s, n) in enumerate(ch) if SKIP.match(n)]
        if spans:
            out[key + (' alt' if alt else '')] = spans
    text = json.dumps(out, separators=(',', ':'))
    (HERE / 'skips.json').write_text(text + '\n')
    js = HERE / 'pace.user.js'
    src = js.read_text()
    src, n = re.subn(r'^const SKIPS = .*;$', lambda _: f'const SKIPS = {text};', src, count=1, flags=re.M)
    assert n == 1, 'no SKIPS line in pace.user.js'
    js.write_text(src)
    print(f'{len(out)} files with skips over {len(keys)} episodes')


if __name__ == '__main__':
    main()

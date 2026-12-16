#!/usr/bin/env python3
"""Build README.md and site/deep-dive.html from DEEP-DIVE.md.

README.md        = scripts/README.head.md + DEEP-DIVE.md (headings kept)
site/deep-dive.html = DEEP-DIVE.md rendered with a tiny Markdown subset
                      (headings, paragraphs, lists, tables, code, quotes, images, links).
Run from the repo root:  python3 scripts/render_docs.py
"""
import html, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
md = (ROOT / 'DEEP-DIVE.md').read_text()
(ROOT / 'README.md').write_text((ROOT / 'scripts/README.head.md').read_text() + md)


def slug(t):
    return re.sub(r'[^a-z0-9]+', '-', re.sub(r'<.*?>', '', t).lower()).strip('-')


def inline(t):
    codes = []
    t = re.sub(r'`([^`]+)`', lambda m: codes.append(m.group(1)) or f'\x00{len(codes) - 1}\x00', t)
    t = html.escape(t, quote=False)
    t = re.sub(r'!\[([^\]]*)\]\(([^)]+)\)', lambda m: f'<img src="{m.group(2).replace("site/media/", "media/")}" alt="{m.group(1)}" loading="lazy" />', t)
    t = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', r'<a href="\2">\1</a>', t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])', r'<em>\1</em>', t)
    return re.sub(r'\x00(\d+)\x00', lambda m: f'<code>{html.escape(codes[int(m.group(1))])}</code>', t)


out, toc, lines, i = [], [], md.split('\n'), 0
while i < len(lines):
    ln = lines[i]
    if ln.startswith('```'):
        lang, buf = ln[3:].strip(), []
        i += 1
        while not lines[i].startswith('```'):
            buf.append(lines[i]); i += 1
        cls = ' class="art"' if not lang else f' data-lang="{lang}"'
        out.append(f'<pre{cls}><code>{html.escape(chr(10).join(buf))}</code></pre>')
    elif m := re.match(r'(#{1,4}) (.*)', ln):
        n, text = len(m.group(1)), m.group(2)
        sid = slug(text)
        if n == 2: toc.append((sid, text))
        out.append(f'<h{n} id="{sid}">{inline(text)}</h{n}>')
    elif ln.strip() == '---':
        out.append('<hr />')
    elif ln.startswith('> '):
        out.append(f'<blockquote>{inline(ln[2:])}</blockquote>')
    elif re.match(r'!\[[^\]]*\]\([^)]+\)\s*$', ln):
        alt = re.match(r'!\[([^\]]*)\]', ln).group(1)
        out.append(f'<figure>{inline(ln)}<figcaption>{html.escape(alt)}</figcaption></figure>')
    elif ln.startswith('|'):
        rows = []
        while i < len(lines) and lines[i].startswith('|'):
            rows.append([c.strip() for c in lines[i].strip().strip('|').split('|')]); i += 1
        i -= 1
        head, body = rows[0], [r for r in rows[1:] if not set(''.join(r)) <= set('-: ')]
        imgs = ' class="gallery"' if all(c.startswith('![') for c in body[0]) else ''
        out.append(f'<div class="tbl"><table{imgs}><thead><tr>' + ''.join(f'<th>{inline(c)}</th>' for c in head) + '</tr></thead><tbody>'
                   + ''.join('<tr>' + ''.join(f'<td>{inline(c)}</td>' for c in r) + '</tr>' for r in body) + '</tbody></table></div>')
    elif ln.startswith('- '):
        items = []
        while i < len(lines) and lines[i].startswith('- '):
            items.append(lines[i][2:]); i += 1
        i -= 1
        out.append('<ul>' + ''.join(f'<li>{inline(x)}</li>' for x in items) + '</ul>')
    elif ln.strip():
        buf = [ln]
        while i + 1 < len(lines) and lines[i + 1].strip() and not re.match(r'(```|#|\||- |> |---|!\[)', lines[i + 1]):
            i += 1; buf.append(lines[i])
        out.append(f'<p>{inline(" ".join(buf))}</p>')
    i += 1

nav = ''.join(f'<a href="#{s}">{inline(t)}</a>' for s, t in toc)
page = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Deep dive · Saitec Office</title>
<meta name="description" content="How the 3D office gets its light: CSS3D hole punching, a postMessage relay, and a one-pass atmosphere shader." />
<meta property="og:image" content="https://saitec.github.io/saitec-office/media/og.jpg" />
<link rel="icon" href="media/favicon.ico" />
<style>
:root{{--canvas:#f6f5f4;--strong:#262628;--text:#5f5f63;--faint:#a3a3a6;--line:rgba(0,0,0,.08);--accent:#e2574c;--well:#efeeec;
  --font:system-ui,-apple-system,"Segoe UI",sans-serif;--mono:"SF Mono","SFMono-Regular",ui-monospace,Menlo,Consolas,monospace}}
*{{box-sizing:border-box}}
html{{scroll-behavior:smooth;scroll-padding-top:72px}}
body{{margin:0;background:var(--canvas);color:var(--strong);font:17px/1.65 var(--font);-webkit-font-smoothing:antialiased}}
.top{{position:sticky;top:0;z-index:5;height:56px;display:flex;align-items:center;gap:20px;padding:0 max(20px,5vw);
  background:color-mix(in srgb,var(--canvas) 80%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}}
.top a{{text-decoration:none;color:var(--text);font-size:14px}}
.top .mark{{color:var(--strong);font-weight:600;font-size:15px}}
.top .mark span{{color:var(--faint);font-weight:500;font-size:13px;margin-left:6px}}
.top nav{{margin-left:auto;display:flex;gap:20px;align-items:center}}
.btn{{display:inline-flex;align-items:center;height:32px;padding:0 14px;border-radius:999px;background:#111;color:#fff !important;font-weight:500;font-size:13px}}
.wrap{{display:grid;grid-template-columns:220px minmax(0,760px);gap:56px;justify-content:center;padding:48px max(20px,5vw) 120px}}
aside{{position:sticky;top:88px;align-self:start;display:grid;gap:2px;font-size:13.5px}}
aside a{{color:var(--text);text-decoration:none;padding:5px 10px;border-radius:6px;line-height:1.35}}
aside a:hover{{background:var(--well);color:var(--strong)}}
main h1{{font-weight:300;font-size:clamp(38px,5vw,58px);line-height:1.05;letter-spacing:-.035em;margin:0 0 18px}}
main h2{{font-weight:500;font-size:28px;letter-spacing:-.02em;margin:72px 0 14px;padding-top:28px;border-top:1px solid var(--line)}}
main h3{{font-weight:600;font-size:19px;margin:40px 0 8px}}
main p,main li{{color:var(--text)}}
main strong{{color:var(--strong)}}
main a{{color:var(--strong);text-decoration-color:rgba(226,87,76,.5);text-underline-offset:3px}}
blockquote{{margin:0 0 28px;font-size:21px;line-height:1.45;color:var(--strong);font-weight:300;letter-spacing:-.01em}}
code{{font:13.5px/1 var(--mono);background:var(--well);padding:2px 5px;border-radius:5px;color:#3a3a3d}}
pre{{margin:22px 0;padding:18px 20px;border-radius:12px;background:#151517;color:#d6d6da;overflow-x:auto;font:13px/1.6 var(--mono);box-shadow:0 0 0 1px rgba(0,0,0,.06),0 18px 40px -22px rgba(0,0,0,.5)}}
pre code{{background:none;padding:0;color:inherit;font:inherit}}
pre.art{{background:#fff;color:#3a3a3d;box-shadow:0 0 0 1px var(--line)}}
pre.art:first-of-type{{color:var(--accent);font-size:9.5px;line-height:1.15;text-align:center}}
figure{{margin:26px 0;}}
figure img{{width:100%;border-radius:12px;display:block;box-shadow:0 0 0 1px rgba(0,0,0,.06),0 24px 50px -24px rgba(50,50,93,.35)}}
figcaption{{font-size:13px;color:var(--faint);margin-top:10px}}
.tbl{{overflow-x:auto;margin:22px 0}}
table{{border-collapse:collapse;width:100%;font-size:14.5px}}
th{{text-align:left;font-weight:600;font-size:13px;color:var(--strong);padding:8px 10px;border-bottom:1px solid var(--line)}}
td{{padding:9px 10px;border-bottom:1px solid var(--line);color:var(--text);vertical-align:top}}
table.gallery td{{padding:4px;border:0}} table.gallery th{{border:0;padding:4px}}
table.gallery img{{width:100%;border-radius:8px;display:block}}
hr{{border:0;border-top:1px solid var(--line);margin:40px 0}}
ul{{padding-left:20px}} li{{margin:6px 0}}
.foot{{text-align:center;color:var(--faint);font-size:13px;padding:0 0 60px}}
@media (max-width:980px){{.wrap{{grid-template-columns:1fr}} aside{{display:none}} .top nav a:not(.btn){{display:none}}}}
</style>
</head>
<body>
<header class="top"><a class="mark" href="./">Saitec Office<span>2027</span></a>
<nav><a href="./">Showcase</a><a href="https://github.com/saitec/saitec-office">GitHub</a><a class="btn" href="office/">Walk in</a></nav></header>
<div class="wrap"><aside>{nav}</aside><main>
{chr(10).join(out)}
</main></div>
<p class="foot"><a href="./" style="color:inherit">← Back to the showcase</a></p>
</body>
</html>
'''
(ROOT / 'site/deep-dive.html').write_text(page)
print('README.md', len((ROOT / 'README.md').read_text().split()), 'words · deep-dive.html', len(page) // 1024, 'KB')

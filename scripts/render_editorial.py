"""Generate a local-only review board from the same validated editorial bundle."""
from pathlib import Path
from html import escape
import hashlib
import json
import math
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'services/api'))
from app.content.editorial import load_bundle


def diagram_svg(group):
    diagram = group.diagram
    if diagram.kind == 'table':
        return '<div class="comparison">' + ''.join(f'<div><strong>{escape(n.word)}</strong><p>{escape(n.label)}</p></div>' for n in diagram.nodes) + '</div>'
    if len(diagram.nodes) == 4:
        coordinates = [(140, 70), (520, 70), (520, 240), (140, 240)]
    else:
        coordinates = [(110, 70), (340, 70), (570, 70), (340, 240), (570, 240)]
    positions = {n.word: p for n, p in zip(diagram.nodes, coordinates)}
    parts = ['<svg role="img" aria-label="' + escape(diagram.title, quote=True) + '" viewBox="0 0 690 315"><defs><marker id="arrow-' + group.slug + '" markerWidth="9" markerHeight="9" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8" fill="#53695f"/></marker></defs>']
    for edge in diagram.edges:
        x, y = positions[edge.source]
        tx, ty = positions[edge.target]
        dx, dy = tx - x, ty - y
        distance = math.hypot(dx, dy)
        # Intersection with 160x52 node rectangles, plus arrow clearance.
        offset = min(80 / (abs(dx) / distance or 1e-9), 26 / (abs(dy) / distance or 1e-9)) + 8
        ux, uy = dx / distance, dy / distance
        parts.append(f'<path d="M{x + offset*ux:.1f},{y + offset*uy:.1f} L{tx-offset*ux:.1f},{ty-offset*uy:.1f}" stroke="#53695f" stroke-width="2" fill="none" marker-end="url(#arrow-{group.slug})"/>')
    for node in diagram.nodes:
        x, y = positions[node.word]
        parts.append(f'<rect x="{x-80}" y="{y-26}" width="160" height="52" rx="10" fill="#edf4f9" stroke="#355f8d"/><text x="{x}" y="{y+6}" text-anchor="middle" fill="#203c32" font-size="19">{escape(node.word)}</text>')
    return ''.join(parts) + '</svg>'


def main():
    source = ROOT / 'data/editorial/starter-v1.json'
    bundle = load_bundle(source)
    sections = []
    for group in bundle.groups:
        items = []
        for sense in group.senses:
            refs = ' · '.join(f'<a href="{escape(str(url), quote=True)}" rel="noreferrer">概念依据 {i+1}</a>' for i, url in enumerate(sense.evidence))
            items.append(f'''<article><div class="word"><h3>{escape(sense.word)}</h3><span>{escape(sense.pos)} · {escape(sense.domain)} · 待审核</span></div>
<p>{escape(sense.definition_zh)}</p><p lang="en">{escape(sense.definition_en)}</p><blockquote>{escape(sense.example_en)}<br>{escape(sense.example_zh)}</blockquote>
<p class="prompt">题目草稿：{escape(sense.prompt)}</p><details><summary>查看参考答案与判分草稿</summary><p>{escape(' / '.join(sense.answer))}</p><p>{escape(sense.rubric)}</p></details><p class="meta">{refs} · 例句为项目原创</p></article>''')
        edges = '；'.join(f'{edge.source} → {edge.target}（{edge.label}）' for edge in group.diagram.edges)
        sections.append(f'<section id="{group.collection_id}"><span class="tag">{group.collection_id.upper()} · draft · v{group.version}</span><h2>{escape(group.title)}</h2><p>{escape(group.learning_goal)}</p><figure>{diagram_svg(group)}<figcaption>{escape(group.diagram.note)}</figcaption></figure><p class="meta">{escape(edges)}</p>{"".join(items)}</section>')
    html = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>WordTree · 内容样板审阅</title><style>
*{box-sizing:border-box}body{margin:0;background:#f4f7f5;color:#203c32;font:16px/1.8 system-ui,"Microsoft YaHei",sans-serif}header,main{max-width:1080px;margin:auto;padding:28px}header{padding-top:42px}h1{font-size:32px}h2{font-size:27px}h3{font:600 25px Georgia,serif;margin:0}a{color:#22634b;text-underline-offset:4px}.notice{border-left:5px solid #925417;background:#fbf0de;padding:18px}nav{display:flex;gap:24px;flex-wrap:wrap}section{background:white;border:1px solid #d6e1d9;border-radius:16px;margin:0 0 32px;padding:30px}article{border-top:1px solid #d6e1d9;margin-top:26px;padding-top:24px}.word{display:flex;gap:16px;align-items:center;flex-wrap:wrap}.meta,.word span,figcaption{color:#53695f;font-size:14px}.tag{color:#22634b;background:#eaf2ed;border-radius:6px;padding:5px 10px}blockquote{background:#eef3ef;padding:16px 20px;margin:16px 0;border-radius:8px}.prompt{background:#fbf0de;padding:12px 16px;border-radius:8px}details{border:1px solid #d6e1d9;padding:12px 16px;border-radius:8px}summary{cursor:pointer;min-height:30px}figure{margin:24px 0}svg{display:block;width:100%;height:auto}.comparison{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}.comparison>div{background:#eaf2ed;border-radius:10px;padding:18px}.comparison strong{font:23px Georgia,serif}.comparison p{margin-bottom:0}@media(max-width:600px){header,main{padding:20px 14px}section{padding:20px 16px}.comparison{grid-template-columns:1fr}h1{font-size:27px}h2{font-size:24px}}
</style><header><p class="tag">WordTree · 编辑审阅样板</p><h1>把词形、含义与图示准确地连起来</h1><p class="notice">未发布草稿：三个主题、13 个义项。此文件供本地审阅，不是正式学习课程，没有账号、进度或评分记录。内容需继续做专业与教学审核。</p><nav><a href="#ielts">雅思 · 资源使用</a><a href="#toefl">托福 · 水循环</a><a href="#cs">计算机 · HTTP</a></nav></header><main>'''+''.join(sections)+f'<p>作者：{escape(bundle.author)} · 原创文本与结构图 · 无外部照片/音频</p></main></html>'
    out = ROOT / 'output/phase-03'
    out.mkdir(parents=True, exist_ok=True)
    target = out / 'editorial-preview.html'
    target.write_text(html)
    receipt = dict(source='data/editorial/starter-v1.json', source_sha256=hashlib.sha256(source.read_bytes()).hexdigest(),
                   renderer_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(), html_sha256=hashlib.sha256(target.read_bytes()).hexdigest(), status='draft', public=False)
    (out / 'editorial-preview.manifest.json').write_text(json.dumps(receipt, indent=2)+'\n')
    print('Review board generated: output/phase-03/editorial-preview.html (local-only draft).')


if __name__ == '__main__':
    main()

"""Build the private-review kitchen manuscript preview; never publishes a lesson."""
from pathlib import Path
from html import escape
import hashlib
import json
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output/phase-05-02a'


def render():
    source = ROOT / 'data/editorial/kitchen-draft-v1.json'
    draft = json.loads(source.read_text())
    assert draft['manuscript_only'] is True and draft['review_status'] == 'draft'
    words = draft['words']
    assert len(words) == len({w['word'] for w in words}) == 10
    for word in words:
        assert ''.join(word['syllables']) == word['word'] and word['phonetic']
        assert set(word['position']) == {'x', 'y'}
        assert all(0 <= value <= 100 for value in word['position'].values())
        assert word['evidence'] and all(u.startswith('https://') for u in word['evidence'])
    svg_path = ROOT / 'design/step-05/kitchen.svg'
    svg = svg_path.read_text()
    ET.fromstring(svg)
    assert '<script' not in svg and 'http' not in svg.replace('http://www.w3.org/2000/svg', '')
    labels = ''.join(f'<a class="label" href="#{w["word"]}" style="left:{w["position"]["x"]}%;top:{w["position"]["y"]}%"><strong lang="en">{escape(w["word"])}</strong><span>{escape(w["definition_zh"])}</span></a>' for w in words)
    rows = ''.join(f'<tr id="{w["word"]}"><th scope="row" lang="en">{escape(w["word"])}</th><td>/{escape(w["phonetic"])}/<br>{escape(" · ".join(w["syllables"]))}</td><td>{escape(w["definition_zh"])}<br><small>{escape(w["definition_en"])}</small></td><td lang="en">{escape(w["example_en"])}<br><span lang="zh">{escape(w["example_zh"])}</span><details><summary>联想与边界</summary>{escape(w["memory"])}<br>{escape(w["caution"])}</details></td></tr>' for w in words)
    page = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>厨房看图词汇 · 未发布审阅稿</title><style>
:root{--art-wall:#f8f2e6;--art-floor:#eadcc6;--art-outline:#597369;--art-wood:#cba97e;--art-sky:#d5e9ed;--art-leaf:#9bbda0;--art-shirt:#9ccbb5;--art-trousers:#a0b9d4;--art-sale:#b46f58;--art-sun:#e8bf68;--art-shadow:#e4e9e3}*{box-sizing:border-box}body{margin:0;padding:32px;background:#f5f8f5;color:#203c32;font:16px/1.7 system-ui,sans-serif}main{max-width:1180px;margin:auto}h1{font-size:32px;margin:12px 0}p{max-width:950px}.status{background:#f6e7ce;border-radius:12px;padding:16px 20px}.scroll{overflow:auto;border:1px solid #d6e2d9;border-radius:14px;background:white;margin:24px 0}.scene{position:relative;width:900px;height:560px;margin:auto}.scene>svg{display:block;width:900px;height:560px}.label{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;text-decoration:none;align-items:center;padding:6px 12px;background:#ffffffef;border:1px solid #b6c8bb;border-radius:9px;color:#203c32;box-shadow:0 3px 9px #203c3210;min-height:44px}.label strong{font:600 18px Georgia,serif}.label span{font-size:13px;white-space:nowrap}a:focus-visible,summary:focus-visible{outline:3px solid #22634b;outline-offset:3px}table{border-collapse:collapse;width:100%;min-width:850px;text-align:left}th,td{padding:18px;border-bottom:1px solid #e1e8e2;vertical-align:top}th[scope=row]{font:600 20px Georgia,serif}thead{background:#eaf2ed}td small{font-size:14px;color:#597369}details{margin-top:10px;font-size:14px}summary{cursor:pointer;color:#22634b}tr:target{background:#edf5ef}footer{font-size:14px;color:#597369;margin:30px 0}@media(max-width:700px){body{padding:20px}h1{font-size:27px}}
</style><main><div class="status"><strong>未发布审阅稿 · 10 个词条</strong><br>尚未接入生产课程、没有成绩或账号。源稿、位置与语音标注待进一步教学审校。</div><h1>走进厨房：烹饪与收纳</h1><p>点击图中词条，跳到下方对应解释。冰箱、水槽、炉灶与烤箱有各自的位置；餐具为了辨认而放大，比例不是实物尺寸。窄屏在图内左右滑动。</p><div class="scroll"><figure class="scene">''' + svg + labels + '''</figure></div><h2>词义、声音与语境</h2><p>音标主要取自本机固定版本 ECDICT，cupboard/drawer 已另用 Cambridge 核对；记音与口音未完全统一；音节是教学标注，不能当作词根切分。SVG 由用户授权的 Claude Code / DeepSeek 协作生成，主维护者已做静态审阅，尚未作为完整课程发布。</p><div class="scroll"><table><thead><tr><th>单词</th><th>音标 / 教学音节</th><th>本组义项</th><th>原创语境 / 联想</th></tr></thead><tbody>''' + rows + '''</tbody></table></div><footer>来源依据：<a href="''' + escape(words[0]['evidence'][0]) + '''">固定版本 ECDICT</a>。词条解释、例句和 SVG 为项目原创草稿，图中联想不作为词源证据。本地审阅页不部署到公开网站。另核对 <a href="https://dictionary.cambridge.org/pronunciation/english/cupboard">cupboard</a> 与 <a href="https://dictionary.cambridge.org/pronunciation/english/drawer">drawer</a> 的英式读法。</footer></main></html>'''
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'kitchen-review.html').write_text(page)
    paths = [source, svg_path, ROOT / 'design/step-05/kitchen-artwork.tsx', Path(__file__), ROOT / 'scripts/render_kitchen_svg.mjs', OUT / 'kitchen-review.html']
    manifest = {'status': 'draft', 'published': False, 'word_count': 10, 'files': {
        str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}}
    (OUT / 'source-manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n')
    print('Kitchen draft: 10 entries validated and rendered; no production publication.')


if __name__ == '__main__':
    render()

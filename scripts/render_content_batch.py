"""Render an unpublished manuscript for local review; never publish to the API."""
from pathlib import Path
import hashlib
import html
import json

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data/editorial/content-batch-draft-v1.json'
OUTPUT = ROOT / 'output/phase-05-04a/review.html'


def main():
    batch = json.loads(SOURCE.read_text())
    if batch.get('published') is not False or batch.get('manuscript_only') is not True:
        raise ValueError('Only unpublished manuscripts may use this review renderer')
    sections, diagrams = [], []
    for group in batch['groups']:
        path = (ROOT / group['diagram_path']).resolve()
        if not path.is_relative_to(ROOT / 'design/step-07'):
            raise ValueError('Diagram path must stay inside its design directory')
        diagram = path.read_text()
        if hashlib.sha256(path.read_bytes()).hexdigest() != group['diagram_sha256']:
            raise ValueError('Diagram/source receipt mismatch')
        if any(token in diagram.lower() for token in ('<script', 'click ', '%%{', 'javascript:', 'https:')):
            raise ValueError('Review diagrams may not contain executable or external content')
        diagrams.append(diagram)
        rows = []
        for entry in group['entries']:
            cells = [entry['word'], entry['pos'], entry['definition_zh'],
                     entry['example_en'] + '\n' + entry['example_zh'],
                     entry['cautions']]
            rows.append('<tr>' + ''.join('<td>' + html.escape(value) + '</td>' for value in cells) + '</tr>')
        sections.append('<section><header><span>DRAFT · ' + html.escape(group['collection_id']) +
                        '</span><h2>' + html.escape(group['title']) +
                        '</h2><p>8 条未发布草稿 · 图卡为单词 / 词性与中文两行</p></header>' +
                        '<div class="chart" id="chart' + str(len(diagrams) - 1) + '"></div>' +
                        '<div class="table-scroll"><table><thead><tr><th>单词</th><th>本课词性</th>' +
                        '<th>本课中文</th><th>原创例句草稿</th><th>义项与图示边界</th></tr></thead><tbody>' +
                        ''.join(rows) + '</tbody></table></div></section>')
    payload = json.dumps(diagrams, ensure_ascii=False).replace('<', '\\u003c')
    page = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>内容草稿审阅 · 未发布</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f7f3;color:#203c32;font:16px/1.6 system-ui,sans-serif}main{max-width:1320px;margin:auto;padding:36px 20px}h1{font-size:30px}h2{margin:4px 0;font-size:25px}.notice{background:#fff0da;border-left:4px solid #b97938;padding:18px 24px;border-radius:12px}section{background:white;border:1px solid #d4e0d7;border-radius:18px;margin:28px 0;overflow:hidden}header{padding:24px}header span{font-size:13px;letter-spacing:1px;color:#547966}header p{margin:4px 0}.chart{padding:24px;background:#f9fbf9;overflow:auto;max-height:720px;border-block:1px solid #e0e9e1}.chart svg{display:block;min-width:750px;margin:auto}.table-scroll{overflow:auto}table{border-collapse:collapse;width:100%;min-width:850px}td,th{padding:16px;text-align:left;vertical-align:top;border-bottom:1px solid #e2e9e4}th{font-size:13px;color:#547966;background:#f8faf8}td{white-space:pre-line;font-size:14px}td:first-child{font-weight:650;white-space:nowrap}footer{font-size:14px;color:#65796d}
</style><main><h1>词根与概念内容 · 本地审阅板</h1><div class="notice"><strong>未发布草稿，不是正式课程。</strong><br>3 个 Claude Code 任务产出，经维护者初审修订；24 条草稿不计入生产词条。来源仅部分核对，音标、题目与完整现代义项交叉核对仍待完成。生产保持 13 主题 / 111 条。</div>''' + ''.join(sections) + '''<footer>本页面只供本地审阅。图的连线按各图说明解读，不统一代表历史派生；所有课程准入均需独立版本与审核收据。</footer></main>
<script id="diagrams" type="application/json">''' + payload + '''</script>
<script type="module">
import mermaid from '../../node_modules/mermaid/dist/mermaid.esm.min.mjs';
mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme:'base',maxEdges:100,themeVariables:{primaryColor:'#eaf2ed',primaryTextColor:'#203c32',primaryBorderColor:'#a5bdac',lineColor:'#7d9485',fontFamily:'system-ui,sans-serif',fontSize:'17px'},flowchart:{htmlLabels:true,useMaxWidth:false,wrappingWidth:320,padding:16,nodeSpacing:26,rankSpacing:46}});
try{const diagrams=JSON.parse(document.querySelector('#diagrams').textContent);for(let i=0;i<diagrams.length;i++){const {svg}=await mermaid.render('draft'+i,diagrams[i]);document.querySelector('#chart'+i).innerHTML=svg;}document.body.dataset.ready='true';}catch(error){document.body.dataset.error='true';console.error('Draft Mermaid rendering failed');}
</script></html>'''
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(page)
    print('Rendered 3 unpublished diagrams and 24 manuscript rows.')


if __name__ == '__main__':
    main()

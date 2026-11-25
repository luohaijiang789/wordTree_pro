'use strict';
const $ = (selector) => document.querySelector(selector);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state = {saved:[],ratings:{},events:[]};
try { const stored = JSON.parse(localStorage.getItem('wordtree-design-v1')); if(stored && Array.isArray(stored.saved) && Array.isArray(stored.events) && stored.ratings && typeof stored.ratings === 'object') state = stored; } catch { /* Private storage can be unavailable. */ }
let course = COURSES[0], group = course.groups[0], selected = group.words[0], filter = '全部分组', query = '', view = 'map';
let catalog = null, libraryRows = [], libraryPage = 0, libraryQuery = '', libraryRequest = 0, toastTimer;
const names = {learn:'词汇探索',library:'本地词库',today:'今日学习',review:'复习中心',saved:'我的生词本'};
const page = () => names[location.hash.slice(1)] ? location.hash.slice(1) : 'learn';
const wordKey = (word) => `${course.id}:${word[0]}`;
function toast(message){ $('#toast').textContent=message; $('#toast').classList.add('visible'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),2500); }
function persist(){ try{ localStorage.setItem('wordtree-design-v1',JSON.stringify(state)); }catch{toast('浏览器未允许保存，记录仅在本次会话保留。');} updateCount(); }
function allSamples(){ return COURSES.flatMap(c=>c.groups.flatMap(g=>g.words.map(w=>({course:c,group:g,word:w,key:`${c.id}:${w[0]}`})))); }
function reviewItems(){return allSamples().filter(item => state.ratings[item.key] === 'again');}
function updateCount(){ $('#review-count').textContent = reviewItems().length; }
function setCourse(id){course=COURSES.find(c=>c.id===id)||COURSES[0];group=course.groups[0];selected=group.words[0];filter='全部分组';query='';$('#search').value='';libraryPage=0;libraryQuery='';render();}
function renderTabs(){
  $('#course-tabs').innerHTML=COURSES.map(c=>`<button class="course-tab ${c.id===course.id?'selected':''}" aria-pressed="${c.id===course.id}" data-course="${c.id}"><span>${c.icon}</span>${c.name}<small>${catalog?catalog.counts[c.id].toLocaleString()+' 词':'示例'}</small></button>`).join('');
  $('#side-courses').innerHTML=COURSES.map(c=>`<button class="side-course ${c.id===course.id?'active':''}" data-course="${c.id}"><span class="course-dot"></span>${c.name}</button>`).join('');
  document.querySelectorAll('[data-course]').forEach(el=>el.onclick=()=>setCourse(el.dataset.course));
}
function matchingGroups(){ return course.groups.filter(g=>(filter==='全部分组'||g.type===filter)&&(!query||[g.root,g.meaning,...g.words.flat()].join(' ').toLowerCase().includes(query))); }
function renderExplore(){
  $('#course-title').textContent=course.name+' · '+course.tag;
  $('#course-description').textContent=course.description;
  const filters=['全部分组',...new Set(course.groups.map(g=>g.type))];
  $('#filters').innerHTML=filters.map(f=>`<button class="filter ${f===filter?'selected':''}" aria-pressed="${f===filter}" data-filter="${f}">${f}</button>`).join('');
  document.querySelectorAll('[data-filter]').forEach(el=>el.onclick=()=>{filter=el.dataset.filter;renderExplore();});
  const groups=matchingGroups();
  $('.learning-grid').hidden=!groups.length;
  $('#start-learning').disabled=!groups.length;
  $('#practice-entry').disabled=!groups.length;
  if(groups.length && !groups.includes(group)){group=groups[0];selected=group.words[0];}
  $('#groups').innerHTML=groups.length?groups.map(g=>`<button class="group-card ${g===group?'current':''}" data-group="${g.id}"><div class="group-meta"><span class="type">${esc(g.type)}</span><span>${g.words.length} 个词汇</span></div><h3>${esc(g.root)}</h3><p>${esc(g.meaning)}</p><div class="word-preview">${esc(g.words.map(w=>w[0]).join(' · '))}</div></button>`).join(''):'<div class="empty">没有匹配的示例分组。可前往「本地词库」搜索全部导入词条。</div>';
  $('#group-count').textContent=`${groups.length} 个示例分组`;
  document.querySelectorAll('[data-group]').forEach(el=>el.onclick=()=>{group=course.groups.find(g=>g.id===el.dataset.group);selected=group.words[0];renderExplore();});
  renderMap();renderWord();
}
function renderMap(){
  $('#group-title').innerHTML=`${esc(group.root)} <span>${esc(group.meaning)}</span>`;
  $('#map-view').setAttribute('aria-pressed',view==='map');$('#list-view').setAttribute('aria-pressed',view==='list');
  if(view==='list'){
    $('#map').innerHTML=`<div class="word-list">${group.words.map((w,i)=>`<button class="list-word ${w===selected?'active':''}" data-word="${i}"><b>${esc(w[0])}</b><small>${esc(w[2])}</small></button>`).join('')}</div>`;
  }else{
    const n=group.words.length;
    const positions=group.words.map((_,i)=>{ const left=i<Math.ceil(n/2), j=left?i:i-Math.ceil(n/2), count=left?Math.ceil(n/2):Math.floor(n/2);return [left?22:78,(j+1)/(count+1)*100]; });
    const paths=positions.map(([x,y])=>`<path d="M 50 50 C ${x<50?34:66} 50, ${x<50?38:62} ${y}, ${x} ${y}"/>`).join('');
    $('#map').innerHTML=`<div class="graph"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${paths}</svg><div class="node root" style="left:50%;top:50%"><b>${esc(group.root)}</b><small>${esc(group.meaning)}</small></div>${group.words.map((w,i)=>`<button class="node ${w===selected?'active':''}" style="left:${positions[i][0]}%;top:${positions[i][1]}%" data-word="${i}" aria-pressed="${w===selected}"><b>${highlight(w[0],group.root)}</b><small>${esc(w[2])}</small></button>`).join('')}</div>`;
  }
  document.querySelectorAll('[data-word]').forEach(el=>el.onclick=()=>{selected=group.words[Number(el.dataset.word)];renderMap();renderWord();});
}
function highlight(word,root){if(!/^[a-z]+$/i.test(root))return esc(word);const at=word.toLowerCase().indexOf(root.toLowerCase());return at<0?esc(word):esc(word.slice(0,at))+'<mark>'+esc(word.slice(at,at+root.length))+'</mark>'+esc(word.slice(at+root.length));}
function renderWord(){
  const w=selected, saved=state.saved.includes(wordKey(w));
  $('#word-detail').innerHTML=`<div class="word-top"><span class="tag">${esc(group.type)}</span><button id="bookmark" class="bookmark ${saved?'saved':''}" aria-label="${saved?'移出生词本':'加入生词本'}" aria-pressed="${saved}">${saved?'★':'☆'}</button></div><h2>${highlight(w[0],group.root)}</h2><div class="phonetic">${esc(w[1])}<button id="audio" class="audio" aria-label="朗读 ${esc(w[0])}">♫</button></div><p class="definition">${esc(w[2])}</p><div class="detail-label">${group.type==='词根词族'||group.type==='词缀构词'?'构词线索':'理解线索'}</div><div class="breakdown">${esc(w[3])}</div><div class="detail-label">${course.id==='cs'?'技术语境':'放进语境'}</div><p class="example">${esc(w[4])}</p><p class="translation">${esc(w[5])}</p><div class="collocation">${esc(w[6])}</div><p class="sample-note">人工编写示例 · 非真题原句</p>`;
  $('#bookmark').onclick=()=>{const k=wordKey(w);state.saved=state.saved.includes(k)?state.saved.filter(v=>v!==k):[...state.saved,k];persist();renderWord();toast(state.saved.includes(k)?'已加入生词本':'已移出生词本');};
  $('#audio').onclick=()=>{if(!('speechSynthesis'in window)){toast('当前浏览器不支持朗读。');return;}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(w[0]);u.lang='en-GB';u.rate=.85;speechSynthesis.speak(u);};
}
function render(){
  const p=page();document.querySelectorAll('[data-page]').forEach(a=>a.classList.toggle('active',a.dataset.page===p));
  $('#page-name').textContent=names[p];$('#heading').innerHTML=p==='learn'?'让词汇，<span>连成知识。</span>':esc(names[p]);
  $('#subtitle').textContent=p==='learn'?'从一个词根出发，理解一组单词。把零散的记忆，变成有迹可循的生长。':p==='library'?'先有可靠的词汇，再为每一个概念找到合适的学习方式。':'理解、回想、应用。让每一次学习留下连接。';
  $('#learn-page').hidden=p!=='learn';$('#other-page').hidden=p==='learn';
  renderTabs();updateCount();
  if(p==='learn')renderExplore();else if(p==='library')loadLibrary();else renderOther(p);
}
function renderOther(p){
  const host=$('#other-page'),all=allSamples(), learned=Object.keys(state.ratings).length;
  if(p==='saved'){
    const items=all.filter(w=>state.saved.includes(w.key));
    host.innerHTML=`<div class="section-heading"><div><h2>留住值得再看的词</h2><p>已收藏 ${items.length} 个示例词汇 · 仅保存在此浏览器</p></div></div>`+(items.length?items.map((item,i)=>`<div class="saved-row"><div><b>${esc(item.word[0])}</b><p>${esc(item.word[2])} · ${item.course.short}</p></div><button class="button" data-open="${i}">查看词条</button></div>`).join(''):'<div class="empty"><h3>生词本还在等待第一片叶子。</h3><p>在词汇探索中点击星标，保存想要复习的单词。</p><a class="button" href="#learn">探索词汇</a></div>');
    document.querySelectorAll('[data-open]').forEach(el=>el.onclick=()=>{const item=items[+el.dataset.open];course=item.course;group=item.group;selected=item.word;location.hash='learn';});return;
  }
  const pending=reviewItems();
  host.innerHTML=`<div class="stat-grid"><div class="stat"><small>已练习的示例词</small><strong>${learned}</strong><small>来自本地练习记录</small></div><div class="stat"><small>需要再次回想</small><strong>${pending.length}</strong><small>你标记为「再想想」的词</small></div><div class="stat"><small>已收藏词汇</small><strong>${state.saved.length}</strong><small>收藏不等于掌握</small></div></div>`;
  if(p==='review'){
    host.innerHTML+=`<div class="empty"><h3>${pending.length?'再见一次，让记忆更牢。':'目前没有待重练的词。'}</h3><p>${pending.length?'回顾上次没能想起的词，先回忆，再揭晓。':'完成一次主动回想后，标记「再想想」的词会出现在这里。'}</p><button class="button primary" id="review-start">${pending.length?'开始重练':'练习当前分组'}</button></div><p class="library-note">此原型演示主动回想与重练队列，尚未实现按日期调度的间隔复习。</p>`;
    $('#review-start').onclick=()=>startStudy(pending.length?pending:group.words.map(w=>({word:w,key:wordKey(w)})));return;
  }
  host.innerHTML+=`<div class="visual-lesson"><div class="eyebrow">YOUR NEXT CONNECTION</div><h2 style="margin-top:12px">今天，从 ${esc(group.root)} 开始</h2><p class="library-note">${esc(group.note)}</p><div class="flow"><div class="flow-step"><b>Connect</b><small>理解词汇关联</small></div><span class="flow-line"></span><div class="flow-step"><b>Recall</b><small>遮住答案，主动回想</small></div><span class="flow-line"></span><div class="flow-step"><b>Apply</b><small>在真实语境中应用</small></div></div><button class="button primary" id="today-start">练习这 ${group.words.length} 个单词</button></div><div class="visual-lesson"><h2>一个概念，多种理解方式</h2><div class="legend"><span>绿色 · 词根与结构</span><span>橙色 · 对比与差异</span><span>蓝色 · 场景与流程</span></div><p class="library-note">词根树、对照表、流程图与实物图各有用途。先理解关系，再用回想验证是否记住。</p></div>`;
  $('#today-start').onclick=()=>startStudy();
}
async function loadLibrary(){
  const request=++libraryRequest,courseId=course.id;
  $('#other-page').innerHTML='<div class="empty">正在读取本地词库…</div>';
  try{
    if(!catalog)throw new Error('catalog');
    const response=await fetch('../../' + catalog.files[courseId]);if(!response.ok)throw new Error('data');
    const rows=await response.json();
    if(request!==libraryRequest||page()!=='library'||courseId!==course.id)return;
    libraryRows=rows;renderLibrary();
  }catch{
    if(request!==libraryRequest||page()!=='library')return;
    $('#other-page').innerHTML='<div class="empty"><h3>本地词库尚未加载。</h3><p>请运行 python3 scripts/import_vocabulary.py，并通过 npm run dev 访问原型。</p></div>';
  }
}
function renderLibrary(){
  const q=libraryQuery.trim().toLowerCase(), matches=libraryRows.filter(w=>!q||w.word.toLowerCase().includes(q)||w.translation.includes(q));
  const total=Math.max(1,Math.ceil(matches.length/30));libraryPage=Math.min(libraryPage,total-1);
  const source=catalog.sources.find(s=>s.id===(course.id==='cs'?'cs-glossary':'ecdict'));
  $('#other-page').innerHTML=`<div class="section-heading"><div><h2>${esc(course.name)} · 本地词库</h2><p>${libraryRows.length.toLocaleString()} 个导入词条，已按标准化词形去重。</p></div><span class="tag">${esc(source.license)} · 固定版本</span></div><div class="library-toolbar"><p class="library-note">${course.id==='cs'?'计算机术语种子集，尚待专业义项与主题审核。':'按 ECDICT 考试标签提取，尚待教学审核。'}<br>来源：<a class="source-link" href="https://github.com/${source.repository}/tree/${source.revision}" target="_blank" rel="noreferrer">${esc(source.repository)}</a></p><label class="search"><span>⌕</span><input id="library-search" type="search" placeholder="搜索全部本地词条" aria-label="搜索全部本地词条" value="${esc(libraryQuery)}"></label></div><div class="table-wrap"><table class="vocab-table"><thead><tr><th>单词 / 术语</th><th>中文释义</th><th>状态</th></tr></thead><tbody>${matches.slice(libraryPage*30,(libraryPage+1)*30).map(w=>`<tr><td>${esc(w.word)}</td><td>${esc(w.translation||'上游未提供')}</td><td><span class="tag">待审核</span></td></tr>`).join('')||'<tr><td colspan="3">未找到匹配词条。</td></tr>'}</tbody></table></div><div class="pager"><span>共 ${matches.length.toLocaleString()} 条 · ${libraryPage+1} / ${total} 页</span><button class="button" id="previous" ${libraryPage===0?'disabled':''}>上一页</button><button class="button" id="next" ${libraryPage>=total-1?'disabled':''}>下一页</button></div><p class="library-note">导入原始词条与教学内容分层保存。词根、配图、流程图和例句经审核后才进入学习分组，避免把词形相似误当成词源关系。</p>`;
  $('#library-search').oninput=event=>{const el=event.target,value=el.value,pos=el.selectionStart;libraryQuery=value;libraryPage=0;renderLibrary();const input=$('#library-search');input.focus();try{input.setSelectionRange(pos,pos);}catch{/* Some browsers do not expose selection for search inputs. */}};
  $('#previous').onclick=()=>{libraryPage--;renderLibrary();};$('#next').onclick=()=>{libraryPage++;renderLibrary();};
}
let session=null;
function renderStudio(mode='flow'){
  document.querySelectorAll('[data-studio]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.studio===mode));
  const host=$('#studio-content');
  if(mode==='flow'){
    host.innerHTML='<div class="studio-layout"><div><span class="tag blue">计算机英语 · Networking</span><h3>一次请求，如何抵达服务器？</h3><p class="library-note">用过程理解 request 和 response，再比较 latency 与 throughput。</p><div class="flow"><div class="flow-step blue"><b>Client</b><small>客户端发出请求</small></div><span class="flow-label">request</span><div class="flow-step"><b>Server</b><small>服务端处理请求</small></div><span class="flow-label">response</span><div class="flow-step blue"><b>Client</b><small>客户端接收响应</small></div></div></div><div class="studio-aside"><div class="detail-label">理解之后，再回忆</div><h3>请求与响应，是同一个方向吗？</h3><p>先沿着流程在脑中走一遍，再说出每个词对应的动作。</p><details><summary>查看解释</summary><p>request 从客户端发往服务端；response 从服务端返回客户端。此图简化了一次交互，未展开 DNS、连接建立等过程。</p></details></div></div>';
  }else if(mode==='compare'){
    host.innerHTML='<span class="tag orange">计算机英语 · 易混概念</span><h3>Latency 与 Throughput，都在描述“快”吗？</h3><div class="table-wrap"><table class="vocab-table"><thead><tr><th>维度</th><th>Latency · 延迟</th><th>Throughput · 吞吐量</th></tr></thead><tbody><tr><td>关注什么</td><td>一次操作需要多久</td><td>单位时间完成多少工作</td></tr><tr><td>常见单位</td><td>毫秒 ms</td><td>请求数 / 秒</td></tr><tr><td>生活类比</td><td>一个人排队买咖啡等了多久</td><td>咖啡店一分钟做了多少杯</td></tr><tr><td>表达</td><td>reduce latency</td><td>increase throughput</td></tr></tbody></table></div><p class="library-note">两者描述不同维度；吞吐量高不代表每次请求延迟低。类比仅辅助理解。</p>';
  }else{
    host.innerHTML='<div class="studio-layout image-lesson"><img src="assets/leaf.svg" alt="叶片与叶脉的原创结构插图，标出 leaf 和 vein"><div><span class="tag">图像词卡 · 示例</span><h3>leaf <span class="muted">/liːf/</span></h3><p>n. 叶；叶片</p><div class="detail-label">把词和对象连接起来</div><p class="library-note">A leaf has a network of veins.<br>叶片中有一张叶脉网络。</p><details><summary>把图片收起来，试着回想</summary><p>leaf 的复数是 leaves。vein 在植物语境里表示叶脉；在人体语境里可表示静脉。</p></details><p class="sample-note library-note">此处为结构插图样例。后续实物照片与生成插图分别标注，逐张保留来源、许可和审核状态。</p></div></div>';
  }
}
function startStudy(items){
  session={items:items||group.words.map(w=>({word:w,key:wordKey(w)})),index:0,revealed:false,known:0};
  if(!session.items.length){toast('请先选择一组词汇。');return;}
  $('#study-dialog').showModal();renderStudy();
}
function renderStudy(){
  const {items,index,revealed}=session,host=$('#study-content');
  if(index>=items.length){host.innerHTML=`<div class="eyebrow">ONE MORE CONNECTION</div><div class="flash-word">学有所长 ✳</div><p>已完成 ${items.length} 个词汇的回想，其中 ${session.known} 个标记为「想起来了」。</p><p>自评用于安排重练，不代表长期掌握。</p><button id="finish-study" class="button primary">完成本次练习</button>`;$('#finish-study').onclick=()=>{$('#study-dialog').close();if(page()!=='learn')render();};return;}
  const w=items[index].word;
  host.innerHTML=`<div class="eyebrow">ACTIVE RECALL · ${index+1} / ${items.length}</div><div class="progress-track"><span style="width:${index/items.length*100}%"></span></div><div class="flash-word">${esc(w[0])}</div><p>先试着说出含义，再想一个使用场景。</p><div class="flash-answer">${revealed?`<h3>${esc(w[2])}</h3><p>${esc(w[3])}</p><p>${esc(w[4])}</p>`:'<p class="reveal-tip">给自己几秒钟，沿着关联寻找答案。</p>'}</div><div class="study-actions">${revealed?'<button class="button" id="again">再想想</button><button class="button primary" id="known">想起来了</button>':'<button class="button primary" id="reveal">揭晓答案</button>'}</div>`;
  if(!revealed){$('#reveal').onclick=()=>{session.revealed=true;renderStudy();};return;}
  const rate=result=>{state.ratings[items[index].key]=result;state.events.push({word:items[index].key,result,at:new Date().toISOString()});if(result==='known')session.known++;session.index++;session.revealed=false;persist();renderStudy();};
  $('#again').onclick=()=>rate('again');$('#known').onclick=()=>rate('known');
}
$('#search').oninput=e=>{query=e.target.value.trim().toLowerCase();renderExplore();};
$('#map-view').onclick=()=>{view='map';renderMap();};$('#list-view').onclick=()=>{view='list';renderMap();};
$('#reset-map').onclick=()=>{selected=group.words[0];renderMap();renderWord();};
$('#start-learning').onclick=()=>startStudy();$('#practice-entry').onclick=()=>startStudy();
$('#about').onclick=()=>$('#about-dialog').showModal();
document.querySelectorAll('[data-studio]').forEach(el=>el.onclick=()=>renderStudio(el.dataset.studio));
window.addEventListener('hashchange',render);
window.addEventListener('keydown',e=>{if(e.key==='/'&&page()==='learn'&&!document.querySelector('dialog[open]')&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();$('#search').focus();}});
render();
renderStudio();
fetch('../../data/catalog.json').then(r=>{if(!r.ok)throw new Error('catalog');return r.json();}).then(data=>{catalog=data;renderTabs();if(page()==='library')loadLibrary();}).catch(()=>{/* Sample lessons remain usable without downloaded collections. */});

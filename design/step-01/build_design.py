"""Build editable SVG design boards. This is a design artifact, not application code."""
from pathlib import Path
from html import escape
import json
import re

HERE = Path(__file__).resolve().parent
OUT = HERE / 'screens'
OUT.mkdir(parents=True, exist_ok=True)
C = {'ink':'#203C32','muted':'#53695F','green':'#22634B','greenBg':'#EAF2ED',
     'blue':'#355F8D','blueBg':'#ECF2F9','amber':'#925417','amberBg':'#FBF0DE',
     'purple':'#71509A','purpleBg':'#F3EDF8','bg':'#F4F7F5','white':'#FFFFFF',
     'line':'#D6E1D9','error':'#9A3C39','errorBg':'#FAEEEB'}
TOKENS = {'version':'design-1.0','status':'design-only','colors':C,
          'type_px':{'body':16,'label':14,'metadata':12,'word':32,'heading':28},
          'line_height':1.65,'spacing_px':[4,8,12,16,24,32,48],
          'radii_px':{'control':8,'panel':12,'sheet':20},
          'min_touch_px':44,'focus':{'width_px':3,'color':'#355F8D','offset_px':3},
          'layout':{'desktop_artboard':[1440,960],'mobile_artboard':[390,844],
                    'sidebar_px':200,'mobile_gutter_px':16,'detail_px':384},
          'semantics':{'root':'green','prefix':'blue','suffix':'purple','contrast':'amber',
                       'process':'blue','status':'text-and-symbol-not-color-only'},
          'numbers':'All learner counts on the artboards are illustrative.'}
(HERE/'design-tokens.json').write_text(json.dumps(TOKENS,ensure_ascii=False,indent=2)+'\n')

def units(s):
    return sum(1 if ord(ch)>255 else .56 for ch in s)


class Art:
    def __init__(self,w,h,title):
        self.w,self.h=w,h
        self.a=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-labelledby="title desc">',
          f'<title id="title">{escape(title)}</title><desc id="desc">WordTree Pro 正式设计矢量线框，控件为静态示意，数字和课程为演示样例。</desc>',
          '<style>text{font-family:"Noto Sans CJK SC","Microsoft YaHei",sans-serif}.word{font-family:Georgia,"Times New Roman",serif}path,line{stroke-linecap:round;stroke-linejoin:round}</style>']
        self.box(0,0,w,h,C['bg'],r=0)
    def add(self,s):self.a.append(s)
    def box(self,x,y,w,h,fill=None,stroke=None,r=12,sw=1):
        self.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill or C["white"]}" stroke="{stroke or "none"}" stroke-width="{sw}"/>')
    def t(self,x,y,s,size=16,fill=None,weight=400,cls='',anchor='start'):
        self.add(f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill or C["ink"]}" font-weight="{weight}" class="{cls}" text-anchor="{anchor}">{escape(str(s))}</text>')
    def lines(self,x,y,s,width,size=16,fill=None,weight=400,leading=None):
        leading=leading or size*1.65
        rows=[]
        for para in str(s).split('\n'):
            current=''
            for token in re.findall(r"[A-Za-z0-9_]+(?:['’./-][A-Za-z0-9_]+)*|\s+|.",para):
                if units(current+token)*size>width and current:
                    rows.append(current.rstrip());current=token.lstrip()
                else:current+=token
            rows.append(current.rstrip())
        for i,row in enumerate(rows):self.t(x,y+i*leading,row,size,fill,weight)
        return y+len(rows)*leading
    def line(self,x1,y1,x2,y2,color=None,sw=1,dash=''):
        self.add(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color or C["line"]}" stroke-width="{sw}" stroke-dasharray="{dash}"/>')
    def path(self,d,color=None,sw=2,fill='none'):
        self.add(f'<path d="{d}" stroke="{color or C["green"]}" stroke-width="{sw}" fill="{fill}"/>')
    def pill(self,x,y,s,kind='green',width=None):
        width=width or max(60,units(s)*14+24)
        self.box(x,y,width,28,C[kind+'Bg'],r=6)
        self.t(x+12,y+19,s,14,C[kind],500)
    def button(self,x,y,w,s,primary=False,kind='green',h=44):
        self.box(x,y,w,h,C[kind] if primary else C['white'],None if primary else C['line'],8)
        self.t(x+w/2,y+h/2+5,s,16,C['white'] if primary else C[kind],600,anchor='middle')
    def label(self,x,y,s):self.t(x,y,s,14,C['muted'])
    def panel(self,x,y,w,h,title=None):
        self.box(x,y,w,h,C['white'],C['line'])
        if title:self.t(x+24,y+35,title,18,weight=600)
    def finish(self,name):
        self.a.append('</svg>');(OUT/(name+'.svg')).write_text('\n'.join(self.a))
        return {'id':name,'file':'screens/'+name+'.svg','width':self.w,'height':self.h}


def shell(title,active='今日学习',course='雅思 IELTS'):
    a=Art(1440,960,title)
    a.box(0,0,200,960,C['white'],r=0);a.line(200,0,200,960)
    a.box(24,26,32,32,C['green'],r=8);a.t(40,49,'w',26,C['white'],600,'word','middle')
    a.t(66,49,'wordtree',22,weight=700);a.label(24,97,'连接词汇，理解世界')
    for i,name in enumerate(['今日学习','词库探索','复习','生词本','工作台']):
        y=136+i*54
        if name==active:a.box(16,y,168,44,C['greenBg'],r=8)
        a.t(32,y+28,name,16,C['green'] if name==active else C['muted'],600 if name==active else 400)
    a.line(24,448,176,448);a.label(24,482,'学习方向')
    for i,name in enumerate(['雅思 IELTS','托福 TOEFL','计算机英语']):
        a.t(32,522+i*40,name,14,C['green'] if name==course else C['muted'],600 if name==course else 400)
    a.box(16,810,168,78,C['bg'],r=8);a.t(28,837,'试学记录保存在本机',14,weight=600);a.label(28,865,'登录后可同步')
    a.label(24,929,'Design 1.0 · 演示数据')
    a.box(201,0,1239,72,C['white'],r=0);a.line(200,72,1440,72)
    a.label(240,44,'我的学习 / '+title)
    a.pill(1200,23,'静态设计稿',width=120)
    return a


def mobile(title,tab='今日',immersive=False):
    a=Art(390,844,title)
    a.box(0,0,390,84,C['white'],r=0)
    a.t(18,22,'9:41',12,weight=600);a.t(309,22,'设计示意',12,C['muted'])
    a.t(18,64,('返回  /  ' if immersive else '')+title,19,weight=650)
    if immersive:a.label(329,64,'设置')
    a.line(0,84,390,84)
    if not immersive:
        a.box(0,772,390,72,C['white'],r=0);a.line(0,772,390,772)
        for i,name in enumerate(['今日','词库','复习','我的']):
            x=48+i*98
            if tab==name:a.box(x-31,782,62,44,C['greenBg'],r=8)
            a.t(x,810,name,14,C['green'] if tab==name else C['muted'],600,anchor='middle')
    return a


def illustration(a,x,y,w,h,mode='action'):
    a.box(x,y,w,h,C['greenBg'] if mode!='network' else C['blueBg'],r=10)
    if mode in ('action','active','reaction'):
        a.box(x+w*.15,y+h*.69,w*.7,h*.08,'#B9D2C0',r=3)
        a.add(f'<circle cx="{x+w*.45}" cy="{y+h*.28}" r="{min(w,h)*.09}" fill="{C["green"]}"/>')
        a.path(f'M {x+w*.45} {y+h*.39} L {x+w*.45} {y+h*.58} M {x+w*.45} {y+h*.45} L {x+w*.65} {y+h*.40} M {x+w*.45} {y+h*.58} L {x+w*.34} {y+h*.7} M {x+w*.45} {y+h*.58} L {x+w*.58} {y+h*.7}',C['green'],max(3,min(w,h)*.045))
        a.box(x+w*.65,y+h*.31,w*.13,h*.19,'#8DB39B',r=3)
        if mode=='reaction':a.path(f'M {x+w*.78} {y+h*.16} L {x+w*.69} {y+h*.30} L {x+w*.8} {y+h*.29} L {x+w*.73} {y+h*.44}',C['amber'],2)
        if mode=='active':
            a.line(x+w*.13,y+h*.34,x+w*.29,y+h*.34,C['green'],2)
            a.line(x+w*.1,y+h*.44,x+w*.25,y+h*.44,C['green'],2)
    elif mode=='law':
        a.box(x+w*.24,y+h*.15,w*.55,h*.65,C['white'],'#9CBBA7',4)
        for i in range(3):a.line(x+w*.34,y+h*(.31+i*.13),x+w*.68,y+h*(.31+i*.13),C['green'],2)
        a.add(f'<circle cx="{x+w*.68}" cy="{y+h*.7}" r="{min(w,h)*.09}" fill="{C["amber"]}"/>')
    elif mode=='geology':
        a.path(f'M {x+w*.08} {y+h*.76} L {x+w*.36} {y+h*.20} L {x+w*.64} {y+h*.76} Z',None,1,'#9FBBA2')
        a.path(f'M {x+w*.35} {y+h*.33} Q {x+w*.49} {y+h*.70} {x+w*.9} {y+h*.76}',C['blue'],4)
        for i in range(4):a.line(x+w*.67,y+h*(.77+i*.035),x+w*.9,y+h*(.77+i*.035),'#B68953',2)
    elif mode=='network':
        a.box(x+20,y+18,104,36,C['white'],'#A4BED4',6)
        a.box(x+w-124,y+18,104,36,C['white'],'#A4BED4',6)
        a.t(x+72,y+42,'Client',16,C['blue'],500,anchor='middle')
        a.t(x+w-72,y+42,'Server',16,C['blue'],500,anchor='middle')
        a.line(x+72,y+56,x+72,y+h-16,'#A4BED4',1,dash='4 4')
        a.line(x+w-72,y+56,x+w-72,y+h-16,'#A4BED4',1,dash='4 4')
        a.line(x+72,y+89,x+w-72,y+89,C['blue'],2)
        a.path(f'M {x+w-80} {y+83} L {x+w-72} {y+89} L {x+w-80} {y+95}',C['blue'],2)
        a.t(x+w/2,y+80,'request',14,C['blue'],anchor='middle')
        a.line(x+w-72,y+136,x+72,y+136,C['blue'],2)
        a.path(f'M {x+80} {y+130} L {x+72} {y+136} L {x+80} {y+142}',C['blue'],2)
        a.t(x+w/2,y+127,'response',14,C['blue'],anchor='middle')


def node(a,x,y,w,word,meaning,selected=False):
    a.box(x,y,w,72,C['greenBg'] if selected else C['white'],C['green'] if selected else C['line'],9,2 if selected else 1)
    a.t(x+16,y+28,word,23,C['green'],600,'word');a.t(x+16,y+53,meaning,14,C['muted'])
    if w>=300:illustration(a,x+w-66,y+8,56,56,{'enact':'law','react':'reaction','active':'active'}.get(word,'action'))


frames=[]
# D01 Daily task: real next action, not a wall of gamification.
a=shell('今日学习')
a.pill(240,100,'雅思 IELTS');a.t(240,166,'今天，从一个连接开始。',30,weight=650)
a.label(240,200,'先完成到期回想，再按自己的时间学习一组新词。')
a.box(1096,110,288,72,C['white'],C['line']);a.label(1116,138,'今日预算');a.t(1116,166,'20 分钟 · 可调整',18,weight=600)
a.panel(240,232,1144,124)
a.pill(264,250,'继续上次',width=100);a.t(392,277,'行动与变化 · act',21,weight=600)
a.label(392,310,'停在第 3 / 5 词 · 理解阶段');a.button(1192,272,168,'继续本次',True)
a.panel(240,380,704,304,'先把学过的，想起来。')
a.t(264,471,'12',52,C['green'],600);a.t(340,471,'张卡片待复习',20)
a.lines(264,515,'先回忆，再揭晓。可以先完成一小段，剩余部分稍后继续。',630,16,C['muted'])
a.pill(264,575,'可先练 6 张',width=130);a.button(264,620,188,'开始复习',True)
a.panel(968,380,416,304,'再学一组新内容')
a.t(992,467,'行动与变化',24,weight=600);a.label(992,501,'act · action · active · react')
a.lines(992,541,'把“采取行动”放回真实语境。',350,16,C['muted'])
a.button(992,620,188,'看看这组')
a.panel(240,708,1144,138,'按自己的节奏，持续一点')
a.label(264,775,'本次进度 3 / 5 词');a.label(624,775,'保存状态：本机已保存');a.label(1040,775,'记录详情在工作台')
a.label(240,900,'数字均为演示；首次使用显示“选方向 / 先试一组”，无到期时不制造复习任务。')
frames.append(a.finish('D01-today'))

# D02 Library: published learning content, not raw imported count as lesson count.
a=shell('词库探索','词库探索')
a.t(240,133,'选择一个方向，建立你的词汇网络。',28,weight=650)
for i,(s,k) in enumerate([('雅思 IELTS','green'),('托福 TOEFL','amber'),('计算机英语','blue')]):
    a.button(240+i*252,165,236,s,i==0,kind=k)
a.panel(240,232,1144,104)
a.t(264,268,'雅思 · 主题表达与阅读理解',22,weight=600)
a.label(264,303,'按学习目标选择主题，理解关联、学习用法，再试着回想。')
a.button(1168,263,192,'阅读这个词库')
for i,s in enumerate(['全部','词根词族','词缀','复合词','对照','场景主题']):a.pill(240+i*140,365,s,kind='green' if i==0 else 'blue',width=128)
a.box(240,418,1144,48,C['white'],C['line'],8);a.label(260,449,'搜索单词、词根、主题或中文释义')
for i,(title,subtitle,words,kind) in enumerate([
 ('行动与变化','词根词族 · 设计样例','act · action · active · react','green'),
 ('环境与可持续发展','场景主题 · 设计样例','sustainable · conserve · emission','blue'),
 ('扩张与收缩','概念对照 · 设计样例','expand / contract','amber')]):
    x=240+i*388;a.panel(x,494,368,274);a.pill(x+20,514,subtitle.split(' · ')[0],kind)
    a.t(x+20,589,title,23,weight=600);a.lines(x+20,626,words,328,16,C['muted'])
    a.button(x+20,702,158,'查看这组',i==0)
a.label(240,817,'未发布或待审核内容不进入正式学习；无课程时提供样例与清楚空态。')
a.label(240,900,'点击组卡片进入探索，保留方向、搜索、筛选和滚动位置。')
frames.append(a.finish('D02-library'))

# D03 Immersive study.
a=Art(1440,960,'D03 组学习 · act 行动义项')
a.box(0,0,1440,84,C['white'],r=0);a.t(32,49,'返回词库',16,C['green'],600)
a.t(240,39,'行动与变化 · act',24,weight=650);a.label(240,66,'雅思 IELTS / 理解关联 / 当前词 1 / 5')
a.pill(1080,25,'中文：显示',width=130);a.button(1230,20,178,'学习偏好')
a.panel(24,108,952,728);a.t(48,146,'词族关系',18,weight=600);a.label(48,174,'围绕 act 理解行动、状态与反应，点击词条查看用法。')
a.pill(48,198,'词根',width=70);a.pill(130,198,'前缀',kind='blue',width=70);a.pill(212,198,'后缀',kind='purple',width=70)
node(a,70,427,194,'act','v. 采取行动',True)
for i,(word,meaning) in enumerate([('action','n. 行动'),('active','adj. 活跃的'),('react','v. 作出反应'),('enact','v. 制定法律')]):
    y=294+i*110;a.path(f'M 264 463 C 380 463 370 {y+36} 484 {y+36}',C['line'],2)
    node(a,484,y,436,word,meaning)
a.box(48,753,904,56,C['bg'],r=8);a.label(64,787,'图示 / 列表互通 · 浏览关联不自动记录为掌握')
a.panel(996,108,420,728)
a.pill(1020,132,'当前义项：采取行动',width=196)
a.t(1020,211,'act',38,C['green'],600,'word');a.label(1110,210,'/ækt/');a.button(1300,174,92,'朗读')
illustration(a,1020,238,372,160)
a.t(1020,433,'v. 采取行动',22,weight=600);a.label(1020,468,'其他义项：演戏 · 法令（展开）')
a.lines(1020,516,'The city must act quickly to protect residents.',364,19)
a.lines(1020,585,'城市必须迅速采取行动，保护居民。',364,16,C['muted'])
a.box(1020,650,372,64,C['greenBg'],r=8);a.label(1036,675,'常见搭配');a.t(1036,699,'take action · 采取行动',17,C['green'],500)
a.button(1020,750,112,'收藏');a.button(1144,750,112,'重点');a.button(1268,750,124,'纠错')
a.box(0,860,1440,100,C['white'],r=0);a.line(0,860,1440,860)
a.button(24,883,160,'上一词');a.label(218,910,'1 / 5 · 本机已保存');a.button(774,883,172,'这组已熟悉');a.button(966,883,172,'下一词');a.button(1158,883,258,'去练习',True)
frames.append(a.finish('D03-study'))

# D04 Practice intentionally has no visible neighboring answers or giant graph.
a=shell('语境练习','词库探索')
a.label(240,119,'行动与变化 / 语境选词');a.t(240,164,'先理解句子，再选择一个词。',28,weight=650)
a.label(240,202,'第 2 / 6 题 · 尚未提交');a.line(240,227,1384,227,sw=4)
a.panel(328,268,968,470)
a.pill(360,292,'语境选词',kind='blue',width=116)
a.lines(360,379,'The city must _____ quickly to protect residents.',860,27,weight=500,leading=45)
a.button(360,449,164,'提示：中文');a.label(546,478,'使用后记为“提示后完成”')
for i,s in enumerate(['act','active','action']):a.button(360+i*296,525,272,s,i==0,h=64)
a.lines(360,655,'还不确定？先试着作答，也可以选择提示。',860,16,C['muted'])
a.button(1096,785,200,'提交答案',True);a.button(328,785,164,'暂停并保存')
a.label(240,900,'此稿展示提交前状态。反馈与无提示回想状态见设计规范；首次错误不被最终选对覆盖。')
frames.append(a.finish('D04-practice'))

# D05 Review: reveal and rate are distinct states, shown as a revealed example.
a=shell('独立回想','复习')
a.t(240,142,'给记忆一点空间。',30,weight=650);a.label(240,181,'复习第 2 / 6 张 · 以下为揭晓后状态')
a.panel(400,232,824,464)
a.pill(432,260,'雅思 · 行动义',width=146);a.t(812,371,'act',62,C['green'],500,'word','middle')
a.t(812,436,'v. 采取行动',25,weight=600,anchor='middle')
a.lines(496,491,'The city must act quickly to protect residents.',632,21,leading=34)
a.lines(496,560,'先回忆再揭晓；看到答案后按实际情况选择。',632,16,C['muted'])
for i,(s,k) in enumerate([('没想起','amber'),('困难','amber'),('想起','green'),('轻松','green')]):a.button(400+i*210,748,194,s,i==2,kind=k,h=52)
a.label(400,840,'揭晓前只显示词条与回忆提示，答案区域不出现在读屏树中。')
a.label(240,900,'评级更新当前卡；收藏、浏览和播放音频不推进排程。')
frames.append(a.finish('D05-review'))

# D06 Reading combines source document capabilities without compressing all type.
a=shell('精读与图像拆解','词库探索')
a.t(240,132,'把一组词，放在一起读懂。',28,weight=650)
a.button(240,160,172,'导图精读',True);a.button(424,160,172,'图像拆解')
a.button(824,160,176,'助记列：开');a.button(1012,160,176,'例句列：开');a.button(1200,160,184,'显示设置')
a.panel(240,238,1144,532)
for x,w,title in [(264,300,'词条与当前义项'),(588,300,'构词与理解线索'),(912,448,'语境与表达')]:
    a.box(x,258,w,46,C['greenBg'],r=6);a.t(x+14,287,title,16,C['green'],600)
rows=[('act','v. 采取行动','行动义可和 quickly、decisively 搭配。','The city must act quickly.'),
      ('action','n. 行动','相关词族：act / action','We need to take action.'),
      ('active','adj. 活跃的','描述状态或参与，如 an active member。','Stay active in group discussions.'),
      ('react','v. 作出反应','re- 与 act 的构词关系。','How do people react to change?')]
for i,(word,meaning,note,example) in enumerate(rows):
    y=322+i*102
    a.box(264,y,300,88,C['white'],C['line'],7);a.t(280,y+33,word,26,C['green'],600,'word');a.label(280,y+64,meaning)
    a.box(588,y,300,88,C['bg'],r=7);a.lines(604,y+30,note,268,15,C['muted'])
    a.box(912,y,448,88,C['white'],C['line'],7);a.lines(928,y+32,example,416,18)
a.button(240,800,164,'上一段');a.label(432,829,'行动与变化 · 位置随词条保存');a.button(1220,800,164,'下一段')
a.label(240,900,'左右翻页、上下选词；输入框中不拦截方向键。手机改为纵向逐词卡。')
frames.append(a.finish('D06-reading'))

# D07 Workbench.
a=shell('工作台','工作台')
a.t(240,138,'记录与偏好，都有自己的位置。',28,weight=650)
a.label(240,178,'日历帮助回看；实际回想与语境表现才用于学习判断。')
a.panel(240,214,720,320,'学习记录')
for i,(n,label) in enumerate([('6','本次练习义项'),('4','首次独立完成'),('2','提示后完成')]):
    x=264+i*226;a.t(x,322,n,44,C['green'],600);a.label(x,357,label)
a.label(264,410,'最近两周 · 有记录的日子')
for i in range(14):a.box(264+i*46,442,32,32,C['greenBg'] if i%3 else C['green'],r=5)
a.label(264,508,'演示数据 · 不以打卡代替记忆效果')
a.panel(984,214,400,320,'当前计划')
a.t(1008,301,'雅思 · 20 分钟 / 天',22,weight=600)
a.lines(1008,347,'目标和预算可调整，不因此清空已有学习记录。',350,16,C['muted'])
a.button(1008,456,180,'管理计划')
a.panel(240,558,1144,284,'学习偏好')
for i,(label,value) in enumerate([('中文呈现','显示 / 遮挡'),('发音','英音 · 自动播放关'),('单词详情','完整 / 简约 / 只朗读'),('阅读','精读 / 图像拆解')]):
    y=626+i*51;a.t(264,y,label,16,weight=500);a.label(672,y,value);a.label(1272,y,'修改')
a.label(240,900,'保存范围与同步状态独立显示；账号过期后保留站内来源，登录后恢复。')
frames.append(a.finish('D07-workbench'))

# Mobile screens use a true 390px artboard, not a shrunk desktop picture.
a=mobile('今日学习')
a.pill(16,102,'雅思 IELTS');a.t(16,172,'今天，先想起一点。',25,weight=650)
a.label(16,207,'20 分钟预算 · 演示数据')
a.panel(16,232,358,136);a.pill(32,247,'继续上次',width=100);a.t(32,305,'行动与变化 · 3 / 5 词',19,weight=600);a.button(218,310,140,'继续本次',True)
a.panel(16,386,358,202);a.t(32,425,'12 张卡片待复习',24,weight=650)
a.lines(32,463,'可以先练 6 张，剩下的稍后继续。',312,16,C['muted'])
a.button(32,524,326,'开始复习',True)
a.panel(16,606,358,120);a.t(32,644,'再学一组新词',18,weight=600);a.label(32,675,'按剩余时间安排，不无限加量');a.label(32,704,'行动与变化 · 查看这组')
frames.append(a.finish('M01-today'))

a=mobile('词库探索','词库')
for i,(s,k) in enumerate([('雅思','green'),('托福','amber'),('计算机','blue')]):a.button(16+i*122,104,114,s,i==0,k)
a.t(16,190,'雅思 · 表达与理解',24,weight=650);a.lines(16,227,'选择已发布的主题与词族，从一小组开始。',352,16,C['muted'])
a.box(16,282,358,48,C['white'],C['line'],8);a.label(32,313,'搜索单词、词根、主题')
for i,(s,k) in enumerate([('全部','green'),('词族','green'),('主题','blue'),('对照','amber')]):a.pill(16+i*91,350,s,k,width=83)
for i,(name,note) in enumerate([('行动与变化','act · action · active · react'),('环境与可持续发展','话题搭配与语境'),('扩张与收缩','expand / contract')]):
    y=400+i*112;a.panel(16,y,358,96);a.t(32,y+35,name,21,weight=600);a.label(32,y+67,note)
frames.append(a.finish('M02-library'))

a=mobile('行动与变化',immersive=True)
a.label(16,112,'雅思 / 理解关联 / 当前词 1 / 5')
a.pill(16,132,'图文',width=72);a.pill(100,132,'列表',kind='blue',width=72);a.pill(184,132,'中文显示',width=110)
a.box(16,180,358,92,C['green'],r=12);a.t(38,219,'act',32,C['white'],600,'word');a.t(38,250,'/ækt/ · v. 采取行动',16,C['white'])
for i,(w,m) in enumerate([('action','n. 行动'),('active','adj. 活跃的'),('react','v. 作出反应'),('enact','v. 制定法律')]):
    y=294+i*92;node(a,34,y,340,w,m);a.line(22,y+25,34,y+25,C['green'],2)
a.line(22,272,22,595,C['green'],2)
a.label(16,699,'点击查看详情；大组按小段展开。')
a.box(0,738,390,106,C['white'],r=0);a.label(16,766,'本机已保存 · 演示');a.button(16,782,122,'上一词');a.button(150,782,224,'去练习',True)
frames.append(a.finish('M03-study'))

a=mobile('单词详情',immersive=True)
a.box(0,100,390,744,C['white'],r=20)
a.pill(16,116,'当前义项：采取行动',width=196)
illustration(a,16,160,358,146)
a.t(16,352,'act',36,C['green'],600,'word');a.label(104,351,'/ækt/');a.button(282,318,92,'朗读')
a.t(16,396,'v. 采取行动',22,weight=650)
a.box(16,420,358,70,C['greenBg'],r=8);a.label(32,447,'搭配');a.t(32,473,'take action · 采取行动',17,C['green'],500)
a.lines(16,531,'The city must act quickly to protect residents.',354,20,leading=32)
a.button(16,608,164,'揭晓中文');a.label(16,679,'其他义项：演戏 · 法令')
a.line(16,708,374,708);a.button(16,730,110,'已熟悉');a.button(138,730,110,'收藏');a.button(260,730,114,'重点')
a.label(16,815,'组内切换：act / action / active / react')
frames.append(a.finish('M04-detail'))

a=mobile('语境练习',immersive=True)
a.label(16,113,'第 2 / 6 题 · 提交前状态');a.line(16,134,374,134,sw=4)
a.panel(16,158,358,330);a.pill(32,176,'语境选词',kind='blue',width=116)
a.lines(32,255,'The city must _____ quickly to protect residents.',320,23,leading=37)
a.button(32,370,160,'提示：中文');a.lines(32,447,'使用提示后，记录为提示后完成。',314,14,C['muted'])
for i,s in enumerate(['act','active','action']):a.button(16,510+i*64,358,s,i==0,h=52)
a.button(16,730,358,'提交答案',True,h=52);a.label(16,818,'答错保留解释，再允许重试。')
frames.append(a.finish('M05-practice'))

a=mobile('独立回想',immersive=True)
a.label(16,112,'复习第 2 / 6 张 · 揭晓前状态')
a.panel(16,150,358,390);a.pill(32,168,'雅思 · 行动义',width=146)
a.t(195,309,'act',62,C['green'],500,'word','middle')
a.lines(48,379,'先说出含义，再想一个使用场景。',296,18,C['muted'])
a.button(32,466,326,'揭晓答案',True)
a.lines(16,591,'答案揭晓后，再显示四级自评。先给自己几秒钟回忆，不急着看答案。',352,16,C['muted'])
a.box(16,699,358,96,C['greenBg'],r=10)
a.label(32,730,'揭晓后的四级选择')
a.t(32,765,'没想起 / 困难 / 想起 / 轻松',16,C['green'])
frames.append(a.finish('M06-review'))

a=mobile('精读与图像拆解',immersive=True)
a.button(16,100,172,'导图精读',True);a.button(200,100,174,'图像拆解')
a.label(16,180,'行动与变化 / 当前义项 2 / 4')
a.panel(16,202,358,488)
a.t(32,252,'action',32,C['green'],600,'word');a.label(32,290,'n. 行动 · /ˈækʃən/')
a.box(32,316,326,74,C['greenBg'],r=8);a.label(48,343,'理解线索');a.t(48,370,'与 act 同族，聚焦行动义。',16)
a.lines(32,440,'We need to take action.',320,24,leading=38)
a.lines(32,503,'我们需要采取行动。',316,16,C['muted'])
a.button(32,556,326,'显示设置')
a.label(32,653,'手机按词纵向读，不缩小整页。')
a.button(16,718,172,'上一词');a.button(200,718,174,'下一词')
a.label(16,817,'切换视图后保留当前词条位置。')
frames.append(a.finish('M07-reading'))

a=mobile('我的学习空间','我的')
a.panel(16,104,358,112);a.t(32,145,'记录有迹可循。',24,weight=650);a.label(32,182,'访客试学 · 记录保存在本机')
for i,(name,value) in enumerate([('生词本','收藏 / 重点 / 笔记'),('我的计划','方向与时间预算'),('学习记录','实际作答与日历'),('发音设置','英音 / 美音 / 自动播放'),('显示与阅读','中文 / 详情 / 阅读样式')]):
    y=238+i*90;a.panel(16,y,358,76);a.t(32,y+30,name,18,weight=600);a.label(32,y+58,value)
a.label(16,730,'登录后同步 · 先确认，再迁移试学记录')
frames.append(a.finish('M08-workbench'))

# Course templates make the three directions concrete without introducing fake photos.
a=Art(1440,900,'三类课程教学样板')
a.t(32,54,'同一套学习闭环，三种内容组织方式。',30,weight=650)
a.label(32,91,'以下词义、图示和例句为设计样例，尚未完成正式教学审核。')
for i,(name,topic,mode,kind) in enumerate([('雅思 IELTS','行动与变化','action','green'),('托福 TOEFL','地质过程','geology','amber'),('计算机英语','请求与响应','network','blue')]):
    x=24+i*472;a.panel(x,120,448,748);a.pill(x+24,144,name,kind,width=170)
    illustration(a,x+24,192,400,176,mode)
    a.t(x+24,409,topic,26,weight=600)
    if i==0:
        a.label(x+24,446,'词族 + 当前义项 + 话题表达')
        for j,(w,m) in enumerate([('act','采取行动'),('action','行动'),('active','活跃的')]):
            a.pill(x+24,474+j*48,w,width=132);a.t(x+178,495+j*48,m,16)
        a.lines(x+24,661,'The city must act quickly to protect residents.',396,22,leading=35)
        a.lines(x+24,766,'检验：遮住释义，选择正确词形，再试着表达。',396,16,C['muted'])
    elif i==1:
        a.label(x+24,446,'学术主题 + 过程 + 概念边界')
        for j,(w,m) in enumerate([('erosion','侵蚀过程'),('sediment','沉积物'),('deposition','沉积过程')]):
            a.pill(x+24,474+j*48,w,'amber',width=154);a.t(x+196,495+j*48,m,16)
        a.lines(x+24,661,'Moving water can carry sediment and deposit it elsewhere.',396,22,leading=35)
        a.lines(x+24,766,'检验：区分过程与物质，用新语境解释。',396,16,C['muted'])
    else:
        a.label(x+24,446,'过程图 + 易混对照 + 工程语境')
        a.pill(x+24,474,'request',kind='blue',width=140);a.t(x+182,494,'客户端发出',16)
        a.pill(x+24,522,'response',kind='blue',width=140);a.t(x+182,542,'服务端返回',16)
        a.line(x+24,585,x+424,585)
        a.t(x+24,624,'latency',22,C['blue'],600,'word');a.t(x+228,624,'throughput',22,C['blue'],600,'word')
        a.label(x+24,657,'多久 · ms');a.label(x+228,657,'多少 · requests/s')
        a.lines(x+24,715,'const response = await fetch(url);',396,18,C['blue'])
        a.lines(x+24,778,'检验：补全流程标签，解释延迟与吞吐量。',396,16,C['muted'])
template=a.finish('T01-course-templates')

# All five observed relationship families get explicit, distinct layouts.
a=Art(1440,930,'五类分组布局与语义图例')
a.t(32,54,'关系不同，布局就不同。',30,weight=650)
a.label(32,92,'词族、词缀、复合、对照、主题分开表达；不以拼写相似自动推断词源。')
for x,title in [(24,'词根 / 词族'),(496,'前后缀构词'),(968,'复合词')]:a.panel(x,120,448,340,title)
a.box(48,267,110,64,C['greenBg'],r=9);a.t(103,307,'act',28,C['green'],600,'word','middle')
for i,s in enumerate(['action','active','react']):
    y=208+i*76;a.path(f'M 158 299 C 205 299 195 {y+24} 242 {y+24}',C['line'],2)
    a.box(242,y,202,48,C['white'],C['line'],8);a.t(260,y+31,s,22,C['green'],500,'word')
a.label(48,437,'有构词依据的关系，按需展开。')
a.pill(520,210,'inter-',kind='blue',width=124);a.t(665,232,'+',22,C['muted']);a.pill(700,210,'action',width=160)
a.t(520,300,'interaction',32,C['green'],600,'word');a.t(520,342,'相互作用 / 互动',18)
a.label(520,405,'前缀与词根颜色固定，附解释。')
a.pill(992,210,'note',width=124);a.t(1138,232,'+',22,C['muted']);a.pill(1170,210,'book',width=160)
a.t(992,300,'notebook',32,C['green'],600,'word');a.t(992,342,'笔记本',18)
a.label(992,405,'真实组合结构，不造字符串拼接。')
a.panel(24,488,684,350,'对照与概念边界')
a.box(48,558,288,86,C['amberBg'],r=8);a.t(68,591,'expand',26,C['amber'],600,'word');a.label(68,622,'扩大 / 扩展')
a.box(360,558,324,86,C['white'],C['line'],8);a.t(380,591,'contract',26,C['amber'],600,'word');a.label(380,622,'收缩 · 此处为动词义项')
a.lines(48,690,'以相同维度比较差异。对应概念、近义和反义要分别标注，不能把 actor 与 actress 当反义词。',620,16,C['muted'])
a.panel(732,488,684,350,'场景主题与过程')
a.pill(756,553,'Networking',kind='blue',width=178)
for i,(word,note) in enumerate([('request','客户端发出'),('response','服务端返回')]):
    x=756+i*322;a.box(x,609,300,74,C['blueBg'],r=8);a.t(x+16,641,word,24,C['blue'],600,'word');a.label(x+16,670,note)
a.lines(756,733,'在同一个通信场景里建立关系；这里不是共同词根。更完整的过程另用流程图展开。',620,16,C['muted'])
a.label(32,892,'教学内容均为设计样例，发布前审核；图形与对应列表共用义项和关系。')
relations=a.finish('T02-group-layouts')

# Flow is a design diagram, not a screenshot of a running application.
a=Art(1440,720,'学习闭环与返回流程')
a.t(32,58,'从选词库到后续复习，每一步都有返回位置。',30,weight=650)
a.label(32,96,'登录后的原站细节尚待核实；此处是本项目的自主交互设计。')
steps=[('选方向','雅思 / 托福 / 计算机'),('学一组','理解关系与当前义项'),('做练习','回想 / 配对 / 语境'),('留下记录','首次答案 / 提示 / 重试'),('后续复习','到期卡片 / 四级评级')]
for i,(title,note) in enumerate(steps):
    x=32+i*280;a.panel(x,168,252,142);a.t(x+20,212,title,24,weight=600);a.lines(x+20,255,note,212,16,C['muted'])
    if i<4:a.line(x+254,239,x+278,239,C['green'],2)
a.path('M 1276 310 L 1276 374 L 718 374 L 718 310',C['blue'],2)
a.t(996,362,'再次主动回想',16,C['blue'],500)
for i,(title,desc) in enumerate([('随时暂停','保存当前会话；今日页继续。'),('自由探索','只浏览不推进排程。'),('阅读模式','保存词条位置，不用页码代替。'),('故障恢复','媒体可降级，提交可安全重试。')]):
    x=32+i*350;a.panel(x,450,326,184);a.t(x+20,490,title,21,weight=600);a.lines(x+20,536,desc,280,16,C['muted'])
flow=a.finish('F01-learning-flow')

manifest={'version':'design-1.0','status':'static-design-not-production','screens':frames,'templates':template,'relations':relations,'flow':flow,
          'total_screen_count':len(frames),'notes':['All counts are illustrative.','No source-site artwork is used in these drawings.','Original illustration is not a photo.']}
(HERE/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print(f'Built {len(frames)} screen wireframes, two teaching boards, learning flow and design tokens.')

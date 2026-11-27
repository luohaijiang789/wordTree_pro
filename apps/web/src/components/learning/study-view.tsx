"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lightbulb,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { Lesson } from "@/lib/api";
import { MermaidMap } from "./mermaid-map";
import { PictureMap } from "./picture-map";
import { RootWorkspace } from "./root-workspace";
import { ConceptWorkspace } from "./concept-workspace";
import { VisualWorkspace } from "./visual-workspace";
import { lessonTree, treeWord } from "./rule-path";

function SpeechButton({ word }: { word: string }) {
  const [supported, setSupported] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    setSupported("speechSynthesis" in window);
    return () => {
      window.speechSynthesis?.cancel();
    };
  }, []);
  function speak() {
    setMessage("");
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = "en-GB";
    utterance.rate = 0.82;
    utterance.voice =
      speechSynthesis.getVoices().find((voice) => voice.lang === "en-GB") ||
      speechSynthesis
        .getVoices()
        .find((voice) => voice.lang.startsWith("en")) ||
      null;
    utterance.onerror = () =>
      setMessage("本次朗读不可用，可以参考音标继续学习。");
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  }
  return (
    <div className="flex flex-col gap-2">
      <Button variant="outline" disabled={!supported} onClick={speak}>
        <Volume2 data-icon="inline-start" />
        听发音
      </Button>
      {message && (
        <p role="status" className="text-sm text-muted-foreground">
          {message}
        </p>
      )}
    </div>
  );
}

export function StudyView({
  lesson,
  mapOpen = false,
}: {
  lesson: Lesson;
  mapOpen?: boolean;
}) {
  const [selected, setSelected] = useState(0);
  const [workspaceOpen, setWorkspaceOpen] = useState(
    mapOpen && lesson.category === "roots",
  );
  const [hideChinese, setHideChinese] = useState(false);
  const [recall, setRecall] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [hint, setHint] = useState(false);
  const word = lesson.words[selected];
  const tree = lessonTree(lesson);
  const wordEdges = tree
    ? tree.edges.flatMap((edge) => {
        const source = treeWord(lesson, edge.source)?.word;
        const target = treeWord(lesson, edge.target)?.word;
        return source && target ? [{ ...edge, source, target }] : [];
      })
    : lesson.diagram.edges;
  const note = lesson.diagram.teaching?.[word.word.toLowerCase()];
  const picture = lesson.category === "pictures";
  const directory = `/${lesson.category}`;
  const typeName = {
    pictures: "看图学英语",
    roots: "词根词缀学习",
    concepts: "概念与流程",
  }[lesson.category];
  function select(index: number) {
    setSelected(index);
    setRevealed(false);
    setHint(false);
  }
  if (lesson.category === "concepts" && lesson.diagram.guide) return <ConceptWorkspace lesson={lesson} />;
  if (lesson.category !== "roots") return <VisualWorkspace lesson={lesson} />;
  return (
    <>
      <div className="study-navigation">
        <Button asChild variant="ghost">
          <Link href={directory}>
            <ArrowLeft data-icon="inline-start" />
            {typeName}
          </Link>
        </Button>
        <Badge variant="secondary">
          {recall ? "主动回想" : `${lesson.words.length} 个关联词条`}
        </Badge>
      </div>
      <header className="study-heading">
        <p className="study-kicker">
          {typeName} ·{" "}
          {lesson.collection_id === "cs"
            ? "计算机英语"
            : lesson.collection_id === "toefl"
              ? "托福话题"
              : "雅思与日常表达"}
        </p>
        <h1>{recall ? "先想一想，再看答案。" : lesson.title}</h1>
        <p>
          {recall
            ? "只与自己的回忆作比较，不评分，也不把一次揭晓当作已经掌握。"
            : lesson.learning_goal}
        </p>
      </header>
      {lesson.category === "roots" && (
        <div className="root-workspace-launch">
          <Button variant="ghost" asChild>
            <Link href={`/practice/${lesson.collection_id}/${lesson.slug}`}>
              语境练习
            </Link>
          </Button>
          <RootWorkspace
            lesson={lesson}
            selected={selected}
            onSelect={select}
            open={workspaceOpen}
            onOpenChange={setWorkspaceOpen}
          />
        </div>
      )}
      <div className="study-toolbar">
        <div className="flex flex-wrap gap-2">
          <Button
            variant={recall ? "outline" : "default"}
            onClick={() => {
              setRecall(false);
              setRevealed(false);
            }}
          >
            图解理解
          </Button>
          <Button
            variant={recall ? "default" : "outline"}
            onClick={() => {
              setRecall(true);
              setRevealed(false);
              setHint(false);
            }}
          >
            遮挡回想
          </Button>
        </div>
        {!recall && (
          <Button
            variant="ghost"
            onClick={() => setHideChinese((value) => !value)}
          >
            {hideChinese ? (
              <Eye data-icon="inline-start" />
            ) : (
              <EyeOff data-icon="inline-start" />
            )}
            {hideChinese ? "显示中文" : "遮住中文"}
          </Button>
        )}
      </div>
      {recall ? (
        <Card className="recall-card">
          <CardHeader>
            <CardDescription>
              当前第 {selected + 1} / {lesson.words.length} 个词条 ·
              不保存为成绩
            </CardDescription>
            <CardTitle>
              <h2>这个意思，对应哪个英语词？</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <p lang="en" className="recall-prompt">
              {word.prompt}
            </p>
            {hint && (
              <p className="recall-hint">中文提示：{word.definition_zh}</p>
            )}
            {revealed && (
              <div className="recall-answer">
                <p>参考词</p>
                <h3 lang="en">{word.answer.join(" / ")}</h3>
                <p>{word.definition_zh}</p>
                <p lang="en">{word.example_en}</p>
                <p>{word.example_zh}</p>
                <SpeechButton word={word.word} />
              </div>
            )}
          </CardContent>
          <CardFooter className="flex-wrap gap-3">
            {!revealed ? (
              <>
                <Button onClick={() => setRevealed(true)}>揭晓参考词</Button>
                <Button variant="outline" onClick={() => setHint(true)}>
                  需要中文提示
                </Button>
              </>
            ) : (
              <Button
                onClick={() => select((selected + 1) % lesson.words.length)}
              >
                下一个词
                <ArrowRight data-icon="inline-end" />
              </Button>
            )}
            <Button variant="ghost" onClick={() => setRecall(false)}>
              回到图解
            </Button>
          </CardFooter>
        </Card>
      ) : (
        <>
          <div className="study-grid">
            <section className="study-map-panel" aria-label="图解与词条选择">
              <div className="diagram-caption">
                <Badge variant="secondary">
                  {picture
                    ? "场景定位"
                    : lesson.diagram.kind === "branches"
                      ? "关联发散"
                      : "关系图解"}
                </Badge>
                <span>
                  {picture && lesson.diagram.kind !== "anatomy"
                    ? "点击标签看解释 · 场景可左右滑动"
                    : "点击图中词条，查看完整解释"}
                </span>
              </div>
              {picture || lesson.diagram.layout === "digital-neighborhood" ? (
                <PictureMap
                  lesson={lesson}
                  selected={selected}
                  onSelect={select}
                  hideChinese={hideChinese}
                />
              ) : lesson.diagram.kind === "table" ? (
                <div className="comparison-grid">
                  {lesson.words.map((item, index) => (
                    <button
                      key={item.id}
                      className="comparison-tile"
                      data-selected={selected === index}
                      aria-pressed={selected === index}
                      onClick={() => select(index)}
                    >
                      <span className="comparison-number">0{index + 1}</span>
                      <strong lang="en">{item.word}</strong>
                      {!hideChinese && <span>{item.definition_zh}</span>}
                      <small>
                        {lesson.diagram.teaching?.[
                          item.word.toLowerCase()
                        ]?.parts
                          ?.map((p) => p.text)
                          .join(" + ")}
                      </small>
                    </button>
                  ))}
                </div>
              ) : (
                !workspaceOpen && (
                  <MermaidMap
                    hideChinese={hideChinese}
                    lesson={lesson}
                    selected={selected}
                    onSelect={select}
                  />
                )
              )}
              <p className="diagram-footnote">{lesson.diagram.note}</p>
              <div
                className="word-selector"
                aria-label="全部词条，图示的列表替代"
              >
                {lesson.words.map((item, index) => (
                  <Button
                    key={item.id}
                    variant={selected === index ? "secondary" : "ghost"}
                    aria-pressed={selected === index}
                    onClick={() => select(index)}
                  >
                    {item.word}
                  </Button>
                ))}
              </div>
            </section>
            <aside
              className="word-detail"
              aria-label="词条解释"
              aria-live="polite"
            >
              <Card>
                <CardHeader>
                  <CardDescription>{word.pos} · 当前义项</CardDescription>
                  <CardTitle>
                    <h2 className="detail-word" lang="en">
                      {word.word}
                    </h2>
                  </CardTitle>
                  <p className="phonetic" lang="en">
                    {note?.phonetic ? `/${note.phonetic}/` : "可使用系统朗读"}
                  </p>
                  <p className="syllables">
                    音节：
                    <span lang="en">
                      {note?.syllables?.join(" · ") || word.word}
                    </span>
                  </p>
                  <SpeechButton word={word.word} />
                </CardHeader>
                <CardContent className="flex flex-col gap-5">
                  {!hideChinese && (
                    <p className="detail-meaning">{word.definition_zh}</p>
                  )}
                  <p lang="en" className="text-muted-foreground">
                    {word.definition_en}
                  </p>
                  {note?.parts && (
                    <section>
                      <h3>构词拆解</h3>
                      <div className="morpheme-parts">
                        {note.parts.map((part, index) => (
                          <div
                            key={index}
                            className="morpheme"
                            data-kind={part.kind}
                          >
                            <strong lang="en">{part.text}</strong>
                            <span>{part.meaning}</span>
                          </div>
                        ))}
                      </div>
                      <p className="detail-caption">
                        色块：蓝色前缀 · 绿色词根/词基 ·
                        紫色后缀。构词边界与音节边界不同。
                      </p>
                    </section>
                  )}
                  {lesson.diagram.kind === "branches" &&
                    wordEdges.some(
                      (edge) =>
                        edge.source === word.word || edge.target === word.word,
                    ) && (
                      <section className="word-paths">
                        <h3>沿构词路径理解</h3>
                        <p>形式与意义的联系；历史借入路线另看词源依据。</p>
                        <div className="flex flex-col gap-2">
                          {wordEdges
                            .filter(
                              (edge) =>
                                edge.source === word.word ||
                                edge.target === word.word,
                            )
                            .map((edge) => {
                              const other =
                                edge.source === word.word
                                  ? edge.target
                                  : edge.source;
                              return (
                                <Button
                                  key={`${edge.source}-${edge.target}`}
                                  variant="outline"
                                  aria-label={`沿构词路径查看 ${other}`}
                                  onClick={() =>
                                    select(
                                      lesson.words.findIndex(
                                        (item) => item.word === other,
                                      ),
                                    )
                                  }
                                >
                                  <span lang="en">
                                    {edge.source} → {edge.target}
                                  </span>
                                  <span>{edge.label}</span>
                                </Button>
                              );
                            })}
                        </div>
                      </section>
                    )}
                  <div className="example-box">
                    <strong>放回语境</strong>
                    <p lang="en">{word.example_en}</p>
                    {!hideChinese && <p>{word.example_zh}</p>}
                  </div>
                  {note?.memory && (
                    <section className="memory-note">
                      <h3>
                        <Lightbulb aria-hidden="true" />
                        记忆联想
                      </h3>
                      <p>{note.memory}</p>
                      <small>用于建立线索，不作为词源证据。</small>
                    </section>
                  )}
                  {note?.caution && (
                    <section className="caution-note">
                      <h3>容易混淆</h3>
                      <p>{note.caution}</p>
                    </section>
                  )}
                  <section>
                    <h3>来历与构词依据</h3>
                    <p>
                      {note?.origin_note ||
                        (note?.parts
                          ? "上方是现代构词的学习拆分；尚未给本词单独编写历史词源，不强行补故事。"
                          : "本词先通过场景和语境理解；历史词源尚未单独补充。")}
                    </p>
                  </section>
                  <details className="source-details">
                    <summary>来源与发音说明</summary>
                    <p>
                      {note?.phonetic_note ||
                        "音标主要取自已固定版本的 ECDICT，口音和记音格式尚未统一。"}
                      音节点号是教学标注，不是词缀切分；实际读法会受口音与连读影响。朗读由设备提供。
                    </p>
                    <p>
                      文本与图示为项目来源核对版，尚非独立专家审定。没有复制来源站点的图片或例句。
                    </p>
                    <ul>
                      {[
                        ...new Set([
                          ...word.evidence,
                          ...(note?.origin_evidence || []),
                        ]),
                      ].map((url) => (
                        <li key={url}>
                          <a href={url} target="_blank" rel="noreferrer">
                            {new URL(url).hostname} ↗
                          </a>
                        </li>
                      ))}
                    </ul>
                  </details>
                </CardContent>
                <CardFooter className="justify-between gap-3">
                  <Button
                    variant="ghost"
                    onClick={() =>
                      select(
                        (selected - 1 + lesson.words.length) %
                          lesson.words.length,
                      )
                    }
                  >
                    <ArrowLeft data-icon="inline-start" />
                    上一词
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => select((selected + 1) % lesson.words.length)}
                  >
                    下一词
                    <ArrowRight data-icon="inline-end" />
                  </Button>
                </CardFooter>
              </Card>
            </aside>
          </div>
          {lesson.diagram.origin && (
            <section className="origin-panel">
              <div>
                <Badge variant="secondary">词源脉络 · 与联想分开</Badge>
                <h2>这些词从哪里来？</h2>
                <p>{lesson.diagram.origin.summary}</p>
              </div>
              <ol className="origin-stages">
                {lesson.diagram.origin.stages.map((stage, index) => (
                  <li key={stage.label}>
                    <span>0{index + 1}</span>
                    <strong>{stage.label}</strong>
                    <p>{stage.meaning}</p>
                  </li>
                ))}
              </ol>
              <div className="origin-links">
                {lesson.diagram.origin.evidence.map((url, index) => (
                  <a key={url} href={url} target="_blank" rel="noreferrer">
                    词源依据 {index + 1} ↗
                  </a>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}

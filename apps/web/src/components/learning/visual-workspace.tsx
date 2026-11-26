"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Minus,
  PanelRight,
  Plus,
  RotateCcw,
  Scan,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Lesson } from "@/lib/api";
import { MermaidMap } from "./mermaid-map";
import { PictureMap } from "./picture-map";

function SceneViewport({
  lesson,
  selected,
  onSelect,
  hideChinese,
}: {
  lesson: Lesson;
  selected: number;
  onSelect: (index: number) => void;
  hideChinese: boolean;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ width: 1000, height: 700 });
  const [manualZoom, setManualZoom] = useState<number | null>(null);
  const anatomy = lesson.diagram.kind === "anatomy";
  const width = anatomy ? 700 : 900;
  const height = anatomy
    ? 800
    : lesson.diagram.image
      ? Math.round(
          (900 * lesson.diagram.image.height) / lesson.diagram.image.width,
        )
      : 520;
  const fit = Math.min(
    1.5,
    Math.max(0.01, (area.width - 32) / width),
    Math.max(0.01, (area.height - 32) / height),
  );
  // Keep labels readable on narrow screens; the explicit fit action can show the entire scene.
  const zoom = manualZoom ?? Math.max(0.65, fit);
  useEffect(() => {
    const panel = viewport.current;
    if (!panel) return;
    const observer = new ResizeObserver(() =>
      setArea({ width: panel.clientWidth, height: panel.clientHeight }),
    );
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const panel = viewport.current;
      const label = panel?.querySelector('button[aria-pressed="true"]');
      if (!panel || !label) return;
      const a = label.getBoundingClientRect(),
        b = panel.getBoundingClientRect();
      if (
        a.left < b.left ||
        a.right > b.right ||
        a.top < b.top ||
        a.bottom > b.bottom
      ) {
        panel.scrollBy({
          left: a.left - b.left + (a.width - b.width) / 2,
          top: a.top - b.top + (a.height - b.height) / 2,
        });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [selected, area, zoom]);
  return (
    <section className="visual-scene" aria-label="场景画布">
      <div className="map-tools">
        <span>
          {Math.round(zoom * 100)}%{lesson.diagram.image && " · AI 插图"}
        </span>
        <div className="flex gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="缩小场景"
            onClick={() => setManualZoom(Math.max(0.1, zoom / 1.2))}
          >
            <Minus />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="恢复场景大小"
            onClick={() => setManualZoom(1)}
          >
            <RotateCcw />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="适应全图"
            onClick={() => {
              setManualZoom(fit);
              viewport.current?.scrollTo({ left: 0, top: 0 });
            }}
          >
            <Scan />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="放大场景"
            onClick={() => setManualZoom(Math.min(2.5, zoom * 1.2))}
          >
            <Plus />
          </Button>
        </div>
      </div>
      <div
        className="visual-scene-viewport"
        ref={viewport}
        tabIndex={0}
        aria-label="可滚动缩放的场景图"
      >
        <div
          className="visual-scene-frame"
          style={{ width: width * zoom, height: height * zoom }}
        >
          <div
            className="visual-picture-stage"
            style={{ width, height, transform: `scale(${zoom})` }}
          >
            <PictureMap
              lesson={lesson}
              selected={selected}
              onSelect={onSelect}
              hideChinese={hideChinese}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function VisualWorkspace({ lesson }: { lesson: Lesson }) {
  const router = useRouter();
  const [selected, setSelected] = useState(0);
  const [hideChinese, setHideChinese] = useState(false);
  const [details, setDetails] = useState(false);
  const [search, setSearch] = useState("");
  const [recall, setRecall] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [hint, setHint] = useState(false);
  const [speechReady, setSpeechReady] = useState(false);
  const [speechMessage, setSpeechMessage] = useState("");
  const word = lesson.words[selected];
  const note = lesson.diagram.teaching?.[word.word.toLowerCase()];
  const scene =
    lesson.category === "pictures" || lesson.diagram.kind === "scene";
  const matches = lesson.words.filter(
    (item) =>
      item.word.toLowerCase().includes(search.trim().toLowerCase()) ||
      item.definition_zh.includes(search.trim()),
  );
  useEffect(() => {
    setSpeechReady("speechSynthesis" in window);
    return () => window.speechSynthesis?.cancel();
  }, []);
  function select(index: number) {
    setSelected(index);
    setDetails(true);
    setRevealed(false);
    setHint(false);
    setSpeechMessage("");
    window.speechSynthesis?.cancel();
  }
  function speak() {
    const utterance = new SpeechSynthesisUtterance(word.word);
    utterance.lang = "en-GB";
    utterance.rate = 0.82;
    utterance.voice =
      speechSynthesis.getVoices().find((voice) => voice.lang === "en-GB") ||
      speechSynthesis
        .getVoices()
        .find((voice) => voice.lang.startsWith("en")) ||
      null;
    utterance.onerror = () =>
      setSpeechMessage("本次朗读不可用，可以参考音标继续学习。");
    setSpeechMessage("");
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) router.push(`/${lesson.category}`);
      }}
    >
      <DialogContent
        fullPage
        showCloseButton={false}
        className="visual-workspace"
      >
        <header className="visual-workspace-header">
          <div className="visual-workspace-heading">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push(`/${lesson.category}`)}
            >
              <ArrowLeft data-icon="inline-start" />
              返回目录
            </Button>
            <DialogTitle asChild>
              <h1>{lesson.title}</h1>
            </DialogTitle>
            <span className="visual-word-count">{lesson.words.length} 词</span>
          </div>
          <DialogDescription className="sr-only">
            {lesson.learning_goal}。点击词条查看说明，Esc 返回目录。
          </DialogDescription>
          <div className="visual-workspace-actions">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/practice/${lesson.collection_id}/${lesson.slug}`}>
                练一练
              </Link>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-pressed={recall}
              onClick={() => {
                setRecall(!recall);
                setRevealed(false);
                setHint(false);
              }}
            >
              {recall ? "回到图解" : "遮挡回想"}
            </Button>
            {!recall && (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setHideChinese(!hideChinese)}
                >
                  {hideChinese ? (
                    <Eye data-icon="inline-start" />
                  ) : (
                    <EyeOff data-icon="inline-start" />
                  )}
                  {hideChinese ? "显示中文" : "遮住中文"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  aria-pressed={details}
                  onClick={() => setDetails(!details)}
                >
                  <PanelRight data-icon="inline-start" />
                  词条说明
                </Button>
              </>
            )}
          </div>
        </header>
        {recall ? (
          <div className="visual-recall">
            <section className="recall-card" aria-label="遮挡回想">
              <p className="text-muted-foreground">
                第 {selected + 1} / {lesson.words.length} 词 · 不保存为成绩
              </p>
              <h2>这个意思，对应哪个英语词？</h2>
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
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                {!revealed ? (
                  <>
                    <Button onClick={() => setRevealed(true)}>
                      揭晓参考词
                    </Button>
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
              </div>
            </section>
          </div>
        ) : (
          <div className="visual-workspace-body" data-details={details}>
            <div className="visual-workspace-canvas">
              {scene ? (
                <SceneViewport
                  lesson={lesson}
                  selected={selected}
                  onSelect={select}
                  hideChinese={hideChinese}
                />
              ) : lesson.diagram.kind === "table" ? (
                <div className="comparison-grid" aria-label="概念对照">
                  {lesson.words.map((item, index) => (
                    <button
                      key={item.id}
                      className="comparison-tile"
                      data-selected={index === selected}
                      aria-pressed={index === selected}
                      aria-label={`选择 ${item.word}`}
                      onClick={() => select(index)}
                    >
                      <strong lang="en">{item.word}</strong>
                      <span>{item.pos}</span>
                      {!hideChinese && <span>{item.definition_zh}</span>}
                    </button>
                  ))}
                </div>
              ) : (
                <MermaidMap
                  lesson={lesson}
                  selected={selected}
                  onSelect={select}
                  hideChinese={hideChinese}
                  overview
                  compact
                />
              )}
            </div>
            {details && (
              <aside
                className="visual-word-detail word-detail"
                aria-label="词条解释"
                aria-live="polite"
              >
                <div className="visual-detail-heading">
                  <h2 className="detail-word" lang="en">
                    {word.word}
                  </h2>
                  <p>
                    {word.pos}
                    {!hideChinese && ` · ${word.definition_zh}`}
                  </p>
                  <p className="phonetic" lang="en">
                    {note?.phonetic ? `/${note.phonetic}/` : ""}
                  </p>
                  {note?.syllables && (
                    <p className="syllables">
                      音节：<span lang="en">{note.syllables.join(" · ")}</span>
                    </p>
                  )}
                  <Button
                    variant="outline"
                    disabled={!speechReady}
                    onClick={speak}
                  >
                    <Volume2 data-icon="inline-start" />
                    听发音
                  </Button>
                  {speechMessage && <p role="status">{speechMessage}</p>}
                </div>
                <p lang="en">{word.definition_en}</p>
                <section className="example-box">
                  <h3>放回语境</h3>
                  <p lang="en">{word.example_en}</p>
                  {!hideChinese && <p>{word.example_zh}</p>}
                </section>
                {note?.parts?.length ? (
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
                  </section>
                ) : null}
                {note?.memory && (
                  <section className="memory-note">
                    <h3>记忆联想</h3>
                    <p>{note.memory}</p>
                  </section>
                )}
                {note?.caution && (
                  <section className="caution-note">
                    <h3>容易混淆</h3>
                    <p>{note.caution}</p>
                  </section>
                )}
                {note?.origin_note && (
                  <section>
                    <h3>来历与构词依据</h3>
                    <p>{note.origin_note}</p>
                  </section>
                )}
                <details className="source-details">
                  <summary>来源与发音说明</summary>
                  <p>
                    {note?.phonetic_note ||
                      "音标主要来自固定版本 ECDICT，口音和记音格式尚未统一。"}
                  </p>
                  <p>
                    音节为教学标注；朗读由设备提供。项目来源核对版，尚非独立专家审定。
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
                <details className="visual-topic-note">
                  <summary>主题说明</summary>
                  <p>{lesson.learning_goal}</p>
                  <p>{lesson.diagram.note}</p>
                  {lesson.diagram.image && (
                    <p>
                      本场景为 AI
                      生成插图，标签与词义由项目逐项核对；不是实景照片。
                    </p>
                  )}
                </details>
                <div className="flex justify-between gap-3">
                  <Button
                    variant="ghost"
                    onClick={() =>
                      select(
                        (selected - 1 + lesson.words.length) %
                          lesson.words.length,
                      )
                    }
                  >
                    上一词
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => select((selected + 1) % lesson.words.length)}
                  >
                    下一词
                  </Button>
                </div>
              </aside>
            )}
          </div>
        )}
        {!recall && (
          <nav
            className="visual-workspace-words word-selector"
            aria-label="本课词条导航"
          >
            <FieldGroup className="visual-word-search">
              <Field orientation="horizontal">
                <FieldLabel className="sr-only" htmlFor="visual-word-query">
                  查找本课单词
                </FieldLabel>
                <Input
                  id="visual-word-query"
                  type="search"
                  maxLength={80}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="查找单词或中文"
                />
              </Field>
            </FieldGroup>
            <div className="visual-word-buttons">
              {matches.map((item) => (
                <Button
                  key={item.id}
                  variant={item.id === word.id ? "secondary" : "ghost"}
                  aria-pressed={item.id === word.id}
                  onClick={() =>
                    select(lesson.words.findIndex((w) => w.id === item.id))
                  }
                >
                  {item.word}
                </Button>
              ))}
            </div>
            {search.trim() && (
              <span role="status">
                {matches.length ? `${matches.length} 个匹配` : "没有匹配的单词"}
              </span>
            )}
          </nav>
        )}
      </DialogContent>
    </Dialog>
  );
}

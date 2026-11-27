"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Lightbulb,
  Volume2,
} from "lucide-react";
import type { Lesson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldLegend,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { MermaidMap } from "./mermaid-map";
import {
  PRACTICE_STORAGE_KEY,
  decodeSessions,
  freshEntry,
  freshSession,
  submitEntry,
  type Entry,
  type PracticeSession,
} from "@/lib/practice-session";

type View = "learn" | "relations" | "practice" | "expression";
export function ConceptWorkspace({
  lesson,
  initialView = "learn",
}: {
  lesson: Lesson;
  initialView?: View;
}) {
  const guide = lesson.diagram.guide!;
  const router = useRouter();
  const bodyRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const glossaryRef = useRef<HTMLElement>(null);
  const [view, setView] = useState<View>(initialView);
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
    mainRef.current?.scrollTo({ top: 0 });
  }, [view]);
  const [stepIndex, setStepIndex] = useState(0);
  const [selected, setSelected] = useState(() =>
    Math.max(
      0,
      lesson.words.findIndex(
        (word) =>
          word.word.toLowerCase() === guide.steps[0].words[0].toLowerCase(),
      ),
    ),
  );
  const [hideChinese, setHideChinese] = useState(false);
  const [showGraph, setShowGraph] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [speechMessage, setSpeechMessage] = useState("");
  const [speechSupported, setSpeechSupported] = useState(false);
  const key = `${lesson.id}:concept:v1`;
  const questionIds = guide.questions.map(
    (q) => `${lesson.id}:concept:${q.id}`,
  );
  const expressionId = `${lesson.id}:concept:expression`;
  const ids = [...questionIds, expressionId];
  const idsKey = JSON.stringify(ids);
  const [session, setSession] = useState<PracticeSession>(() =>
    freshSession(key, ids),
  );
  const [ready, setReady] = useState(false);
  const [storageAllowed, setStorageAllowed] = useState(true);
  const [conflict, setConflict] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    setSpeechSupported("speechSynthesis" in window);
    try {
      const saved = decodeSessions(localStorage.getItem(PRACTICE_STORAGE_KEY))[
        key
      ];
      if (saved && JSON.stringify(saved.ids) === idsKey) setSession(saved);
    } catch {
      setStorageAllowed(false);
      setNotice(
        "本机记录暂不可读，本次可继续学习和练习；请到练习目录清除损坏记录后恢复保存。",
      );
    }
    setReady(true);
    const changed = (event: StorageEvent) => {
      if (event.key === PRACTICE_STORAGE_KEY || event.key === null) {
        setConflict(true);
        setNotice(
          "另一个标签页更新了练习记录，请刷新后继续作答；课程仍可阅读。",
        );
      }
    };
    addEventListener("storage", changed);
    return () => {
      removeEventListener("storage", changed);
      window.speechSynthesis?.cancel();
    };
  }, [key, idsKey]);
  useEffect(() => {
    if (!ready || !storageAllowed || conflict) return;
    try {
      const all = decodeSessions(localStorage.getItem(PRACTICE_STORAGE_KEY));
      all[key] = session;
      const recent = Object.values(all)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 60);
      localStorage.setItem(
        PRACTICE_STORAGE_KEY,
        JSON.stringify(Object.fromEntries(recent.map((s) => [s.key, s]))),
      );
    } catch {
      setStorageAllowed(false);
      setNotice("存储不可用，本次练习仅保留在当前页面。");
    }
  }, [session, ready, storageAllowed, conflict, key]);
  const blocked = !ready || conflict;
  const position = Math.min(session.position, guide.questions.length - 1);
  useEffect(() => {
    if (view !== "practice") return;
    const firstWord = guide.questions[position].words[0].toLowerCase();
    setSelected(
      Math.max(
        0,
        lesson.words.findIndex((word) => word.word.toLowerCase() === firstWord),
      ),
    );
  }, [view, position, guide, lesson.words]);
  const question = guide.questions[position];
  const questionId = questionIds[position];
  const entry = session.entries[questionId] || freshEntry();
  const expressionEntry = session.entries[expressionId] || freshEntry();
  const step = guide.steps[stepIndex];
  const word = lesson.words[selected];
  const note = lesson.diagram.teaching?.[word.word.toLowerCase()];
  const answered = questionIds.filter(
    (id) => session.entries[id]?.first,
  ).length;
  const independent = questionIds.filter(
    (id) =>
      session.entries[id]?.first?.outcome === "matched" &&
      !session.entries[id]?.first?.assisted,
  ).length;
  function update(id: string, transform: (entry: Entry) => Entry) {
    if (blocked) return;
    setSession((s) => ({
      ...s,
      updatedAt: new Date().toISOString(),
      entries: { ...s.entries, [id]: transform(s.entries[id] || freshEntry()) },
    }));
  }
  function selectWord(text: string) {
    const index = lesson.words.findIndex(
      (w) => w.word.toLowerCase() === text.toLowerCase(),
    );
    if (index >= 0) {
      setSelected(index);
      setSpeechMessage("");
      window.speechSynthesis?.cancel();
    }
  }
  function selectStep(index: number) {
    setStepIndex(index);
    selectWord(guide.steps[index].words[0]);
  }
  function goQuestion(index: number) {
    if (blocked) return;
    setSession((s) => ({
      ...s,
      position: index,
      updatedAt: new Date().toISOString(),
    }));
  }
  function speak() {
    if (!speechSupported) return;
    const utterance = new SpeechSynthesisUtterance(word.example_en);
    utterance.lang = "en-GB";
    utterance.rate = 0.85;
    utterance.onerror = () =>
      setSpeechMessage("本次朗读不可用，可继续阅读词义和例句。");
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  }
  const wordButton = (text: string) => (
    <Button
      key={text}
      size="sm"
      variant={word.word === text ? "default" : "outline"}
      aria-label={`选择 ${text}`}
      aria-pressed={word.word === text}
      onClick={() => {
        selectWord(text);
        if (window.matchMedia("(max-width: 760px)").matches)
          glossaryRef.current?.scrollIntoView({ block: "start" });
      }}
    >
      <span lang="en">{text}</span>
    </Button>
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) router.push("/concepts?track=academic");
      }}
    >
      <DialogContent
        fullPage
        showCloseButton={false}
        className="concept-workspace"
      >
        <header className="concept-header">
          <div className="concept-heading">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/concepts?track=academic">
                <ArrowLeft data-icon="inline-start" />
                返回目录
              </Link>
            </Button>
            <div>
              <p>
                {lesson.collection_id === "cs"
                  ? "计算机英语"
                  : lesson.collection_id === "toefl"
                    ? "托福学术话题"
                    : "雅思话题表达"}{" "}
                · {lesson.words.length} 个核心词
              </p>
              <DialogTitle asChild>
                <h1>{lesson.title}</h1>
              </DialogTitle>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setHideChinese((v) => !v)}
            >
              {hideChinese ? (
                <Eye data-icon="inline-start" />
              ) : (
                <EyeOff data-icon="inline-start" />
              )}
              {hideChinese ? "显示中文" : "遮住中文"}
            </Button>
            <Button size="sm" onClick={() => setView("practice")}>
              练一练
              <ArrowRight data-icon="inline-end" />
            </Button>
          </div>
          <DialogDescription className="sr-only">
            {lesson.learning_goal}
            。可按步骤学习、比较关系、完成情境判断并练习英语表达。Esc
            返回概念目录。
          </DialogDescription>
        </header>
        {notice && (
          <Alert>
            <AlertTitle>本机记录</AlertTitle>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}
        <Tabs
          value={view}
          onValueChange={(v) => setView(v as View)}
          className="concept-tabs"
        >
          <TabsList aria-label="本课学习方式">
            <TabsTrigger value="learn">分步理解</TabsTrigger>
            <TabsTrigger value="relations">关系对照</TabsTrigger>
            <TabsTrigger value="practice">
              情境判断 · {guide.questions.length}
            </TabsTrigger>
            <TabsTrigger value="expression">英语表达</TabsTrigger>
          </TabsList>
          <div className="concept-body" ref={bodyRef}>
            <div className="concept-main" ref={mainRef}>
              <TabsContent value="learn">
                <section className="concept-scenario">
                  <Badge variant="secondary">先看这个问题</Badge>
                  <h2 lang="en">{guide.takeaway_en}</h2>
                  <p lang="en">{guide.scenario_en}</p>
                  {!hideChinese && <p>{guide.scenario_zh}</p>}
                </section>
                <div className="concept-learn-layout">
                  <nav className="concept-step-nav" aria-label="案例阅读步骤">
                    <p>
                      沿案例理解 <small>阅读顺序不代表唯一过程</small>
                    </p>
                    <ol>
                      {guide.steps.map((s, i) => (
                        <li key={s.id}>
                          <button
                            type="button"
                            aria-current={stepIndex === i ? "step" : undefined}
                            onClick={() => selectStep(i)}
                          >
                            <span>{String(i + 1).padStart(2, "0")}</span>
                            <div>
                              <strong>{s.title}</strong>
                              <small lang="en">{s.words.join(" · ")}</small>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ol>
                  </nav>
                  <article
                    className="concept-step-detail"
                    aria-label="当前步骤解释"
                  >
                    <p className="concept-eyebrow">
                      CASE WALKTHROUGH · {stepIndex + 1} / {guide.steps.length}
                    </p>
                    <h2>{step.title}</h2>
                    <p lang="en">{step.explanation_en}</p>
                    {!hideChinese && <p>{step.explanation_zh}</p>}
                    <div className="concept-example">
                      <span>放进这个例子</span>
                      <p lang="en">{step.example_en}</p>
                      {!hideChinese && <p>{step.example_zh}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {step.words.map(wordButton)}
                    </div>
                    <div className="concept-step-actions">
                      <Button
                        variant="outline"
                        disabled={stepIndex === 0}
                        onClick={() => selectStep(stepIndex - 1)}
                      >
                        <ArrowLeft data-icon="inline-start" />
                        上一步
                      </Button>
                      {stepIndex < guide.steps.length - 1 ? (
                        <Button onClick={() => selectStep(stepIndex + 1)}>
                          下一步
                          <ArrowRight data-icon="inline-end" />
                        </Button>
                      ) : (
                        <Button onClick={() => setView("relations")}>
                          比较易混概念
                          <ArrowRight data-icon="inline-end" />
                        </Button>
                      )}
                    </div>
                  </article>
                </div>
              </TabsContent>
              <TabsContent value="relations">
                <section className="concept-section-heading">
                  <p className="concept-eyebrow">COMPARE & CONNECT</p>
                  <h2>先分清，再连起来</h2>
                  <p lang="en">{guide.takeaway_en}</p>
                  {!hideChinese && <p>{guide.takeaway_zh}</p>}
                </section>
                <div className="concept-contrast-grid">
                  {guide.contrasts.map((c) => (
                    <article
                      className="concept-contrast"
                      key={`${c.left}:${c.right}`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {wordButton(c.left)}
                        <span aria-hidden> / </span>
                        {wordButton(c.right)}
                      </div>
                      <p lang="en">{c.distinction_en}</p>
                      {!hideChinese && <p>{c.distinction_zh}</p>}
                    </article>
                  ))}
                </div>
                <h2 className="concept-relations-title">
                  图里的每条关系，都说明为什么
                </h2>
                <div className="concept-relation-list">
                  {lesson.diagram.edges.map((edge, i) => (
                    <article key={i}>
                      <div className="concept-edge">
                        {wordButton(edge.source)}
                        <span>
                          <ArrowRight aria-hidden />
                          {edge.label}
                        </span>
                        {wordButton(edge.target)}
                      </div>
                      <p>{edge.explanation}</p>
                    </article>
                  ))}
                </div>
                <Button
                  variant="outline"
                  aria-expanded={showGraph}
                  onClick={() => setShowGraph((v) => !v)}
                >
                  {showGraph ? "收起关系全图" : "查看关系全图"}
                </Button>
                {showGraph && (
                  <div className="concept-overview">
                    <MermaidMap
                      lesson={lesson}
                      selected={selected}
                      onSelect={setSelected}
                      hideChinese={hideChinese}
                      compact
                      overview
                    />
                  </div>
                )}
                <Alert>
                  <AlertTitle>如何读这张图</AlertTitle>
                  <AlertDescription>{lesson.diagram.note}</AlertDescription>
                </Alert>
              </TabsContent>
              <TabsContent value="practice">
                <section className="concept-section-heading">
                  <p className="concept-eyebrow">CHECK THE IDEA</p>
                  <h2>换个情境，还能分清吗？</h2>
                  <p>
                    {answered} / {guide.questions.length} 题已有记录 ·
                    首次无提示匹配 {independent} 题
                  </p>
                </section>
                <nav className="concept-question-nav" aria-label="情境题目">
                  {guide.questions.map((q, i) => (
                    <Button
                      key={q.id}
                      size="sm"
                      variant={i === position ? "default" : "outline"}
                      aria-current={i === position ? "step" : undefined}
                      disabled={blocked}
                      onClick={() => goQuestion(i)}
                    >
                      第 {i + 1} 题
                      {session.entries[questionIds[i]]?.latest ===
                        "matched" && <Check aria-label="已匹配" />}
                    </Button>
                  ))}
                </nav>
                <section className="concept-question" aria-label="当前情境题">
                  <p className="concept-eyebrow">
                    QUESTION {position + 1} / {guide.questions.length}
                  </p>
                  <h2 lang="en">{question.prompt_en}</h2>
                  {!hideChinese && <p>{question.prompt_zh}</p>}
                  <FieldSet disabled={blocked || entry.feedback}>
                    <FieldLegend className="sr-only">
                      选择符合情境的一项
                    </FieldLegend>
                    <FieldGroup>
                      {question.options.map((option) => (
                        <Field
                          key={option.id}
                          orientation="horizontal"
                          className="concept-option"
                        >
                          <input
                            type="radio"
                            name={questionId}
                            id={`${questionId}:${option.id}`}
                            value={option.id}
                            checked={entry.draft === option.id}
                            onChange={() =>
                              update(questionId, (e) => ({
                                ...e,
                                draft: option.id,
                              }))
                            }
                          />
                          <FieldLabel
                            htmlFor={`${questionId}:${option.id}`}
                            lang="en"
                          >
                            {option.text_en}
                          </FieldLabel>
                        </Field>
                      ))}
                    </FieldGroup>
                  </FieldSet>
                  {entry.hint && (
                    <p className="concept-hint">提示：{question.hint_zh}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {!entry.feedback ? (
                      <Button
                        disabled={
                          blocked ||
                          !question.options.some((o) => o.id === entry.draft)
                        }
                        onClick={() =>
                          update(questionId, (e) => ({
                            ...submitEntry(
                              e,
                              e.draft === question.answer
                                ? "matched"
                                : "unmatched",
                            ),
                            reference: true,
                          }))
                        }
                      >
                        核对判断
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        disabled={blocked}
                        onClick={() =>
                          update(questionId, (e) => ({
                            ...e,
                            draft: "",
                            feedback: false,
                          }))
                        }
                      >
                        再试一次
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      disabled={blocked || entry.feedback}
                      onClick={() =>
                        update(questionId, (e) => ({ ...e, hint: true }))
                      }
                    >
                      <Lightbulb data-icon="inline-start" />
                      需要提示
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={blocked}
                      onClick={() => {
                        update(questionId, (e) => ({ ...e, reference: true }));
                        const i = guide.steps.findIndex(
                          (s) => s.id === question.step_id,
                        );
                        selectStep(i);
                        setView("learn");
                      }}
                    >
                      <BookOpen data-icon="inline-start" />
                      回看相关解释
                    </Button>
                  </div>
                  {entry.reference && !entry.feedback && (
                    <p className="text-sm text-muted-foreground">
                      本题已查看解释，后续作答会保留参考记录。
                    </p>
                  )}
                  {entry.feedback && (
                    <div
                      className="concept-answer-feedback"
                      role="status"
                      data-result={entry.latest}
                    >
                      <h3>
                        {entry.latest === "matched"
                          ? "✓ 判断正确"
                          : "× 再看一下概念区别"}
                      </h3>
                      {question.options.map((option) => (
                        <div key={option.id}>
                          <strong lang="en">{option.text_en}</strong>
                          <span>
                            {option.id === question.answer ? " · 参考选择" : ""}
                            {option.id === entry.draft ? " · 你的选择" : ""}
                          </span>
                          <p>{option.explanation_zh}</p>
                        </div>
                      ))}
                      <p className="concept-first-attempt">
                        首次选择：
                        {question.options.find(
                          (option) => option.id === entry.first?.answer,
                        )?.text_en || "未记录选择"}
                        。 首次结果：
                        {entry.first?.outcome === "matched" ? "匹配" : "未匹配"}
                        {entry.first?.assisted
                          ? " · 已使用提示或参考"
                          : " · 作答前未用提示或参考"}
                        。重试不会覆盖首次记录。
                      </p>
                    </div>
                  )}
                  <div className="concept-step-actions">
                    <Button
                      variant="outline"
                      disabled={blocked || position === 0}
                      onClick={() => goQuestion(position - 1)}
                    >
                      上一题
                    </Button>
                    {position < guide.questions.length - 1 ? (
                      <Button
                        disabled={blocked}
                        onClick={() => goQuestion(position + 1)}
                      >
                        下一题
                        <ArrowRight data-icon="inline-end" />
                      </Button>
                    ) : (
                      <Button onClick={() => setView("expression")}>
                        试着用英语解释
                        <ArrowRight data-icon="inline-end" />
                      </Button>
                    )}
                  </div>
                </section>
                <div className="concept-reset">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={blocked}
                    onClick={() => setConfirmReset(true)}
                  >
                    重做本课练习
                  </Button>
                  {confirmReset && (
                    <div className="flex flex-wrap items-center gap-2">
                      <p>会清除本课判断与表达记录。</p>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={blocked}
                        onClick={() => {
                          setSession(freshSession(key, ids));
                          setConfirmReset(false);
                        }}
                      >
                        确认重做
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmReset(false)}
                      >
                        取消
                      </Button>
                    </div>
                  )}
                </div>
              </TabsContent>
              <TabsContent value="expression">
                <section className="concept-expression">
                  <p className="concept-eyebrow">EXPLAIN IT IN ENGLISH</p>
                  <h2>能判断，也试着解释</h2>
                  <p>{guide.expression.prompt_zh}</p>
                  <p className="text-muted-foreground">
                    先写自己的表达，再对照参考。这里自主检查，不自动评分。
                  </p>
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="concept-expression">
                        你的英语解释
                      </FieldLabel>
                      <Textarea
                        id="concept-expression"
                        maxLength={1200}
                        rows={6}
                        value={expressionEntry.draft}
                        disabled={blocked}
                        onChange={(e) =>
                          update(expressionId, (current) => ({
                            ...current,
                            draft: e.target.value,
                          }))
                        }
                        placeholder="Write two or three sentences..."
                      />
                    </Field>
                  </FieldGroup>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      disabled={blocked}
                      onClick={() =>
                        update(expressionId, (e) => ({ ...e, hint: true }))
                      }
                    >
                      看看句式支架
                    </Button>
                    <Button
                      disabled={blocked}
                      onClick={() =>
                        update(expressionId, (e) => ({
                          ...submitEntry(
                            { ...e, reference: true, feedback: false },
                            e.draft.trim() ? "self" : "revealed",
                          ),
                          reference: true,
                        }))
                      }
                    >
                      对照参考表达
                    </Button>
                  </div>
                  {expressionEntry.hint && (
                    <div className="concept-example">
                      <p lang="en">{guide.expression.scaffold_en}</p>
                    </div>
                  )}
                  {expressionEntry.reference && (
                    <div className="concept-expression-reference" role="status">
                      <h3>参考表达 · 可有其他合理写法</h3>
                      <p lang="en">{guide.expression.reference_en}</p>
                      {!hideChinese && <p>{guide.expression.reference_zh}</p>}
                      <h3>读回自己写的句子，检查这几点</h3>
                      <ul>
                        {guide.expression.checklist.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              </TabsContent>
            </div>
            <aside
              ref={glossaryRef}
              className="concept-glossary"
              aria-label="本课词义与用法"
            >
              <Button
                className="concept-glossary-return"
                variant="outline"
                size="sm"
                onClick={() => bodyRef.current?.scrollTo({ top: 0 })}
              >
                回到案例与练习
              </Button>
              {view === "practice" && !entry.reference ? (
                <Alert>
                  <AlertTitle>先独立判断，再看解释</AlertTitle>
                  <AlertDescription>
                    本题作答前先收起词义。需要时可以打开，记录会注明已看参考。
                  </AlertDescription>
                  <Button
                    className="mt-4"
                    variant="outline"
                    disabled={blocked}
                    onClick={() =>
                      update(questionId, (e) => ({ ...e, reference: true }))
                    }
                  >
                    查看本课词义
                  </Button>
                </Alert>
              ) : (
                <>
                  <div className="concept-glossary-heading">
                    <p>WORD IN CONTEXT</p>
                    <h2 lang="en">{word.word}</h2>
                    <Badge variant="secondary">{word.pos}</Badge>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!speechSupported}
                      onClick={speak}
                    >
                      <Volume2 data-icon="inline-start" />
                      听例句
                    </Button>
                  </div>
                  {note?.phonetic && (
                    <p className="concept-phonetic" lang="en">
                      词典记音：{note.phonetic}
                    </p>
                  )}
                  <p lang="en">{word.definition_en}</p>
                  {!hideChinese && (
                    <p className="concept-word-meaning">{word.definition_zh}</p>
                  )}
                  <div className="concept-word-example">
                    <p lang="en">{word.example_en}</p>
                    {!hideChinese && <p>{word.example_zh}</p>}
                  </div>
                  {note?.caution && !hideChinese && (
                    <p className="concept-word-caution">留意：{note.caution}</p>
                  )}
                  {speechMessage && <p role="status">{speechMessage}</p>}
                  <h3>本课全部词条</h3>
                  <div className="flex flex-wrap gap-2">
                    {lesson.words.map((w) => wordButton(w.word))}
                  </div>
                  <details>
                    <summary>内容依据与说明</summary>
                    {note?.phonetic_note && <p>{note.phonetic_note}</p>}
                    <p>{lesson.diagram.note}</p>
                    <p>
                      例句与案例为项目原创教学内容；来源用于核对概念，不表示来源机构审定了本课。
                    </p>
                    <ul>
                      {guide.evidence.map((url, i) => (
                        <li key={url}>
                          <a href={url} target="_blank" rel="noreferrer">
                            概念依据 {i + 1} · {new URL(url).hostname}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </details>
                </>
              )}
              <p className="concept-local-note">
                练习仅保存在本浏览器，可到练习目录清除。匹配记录不等于长期掌握。
              </p>
            </aside>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

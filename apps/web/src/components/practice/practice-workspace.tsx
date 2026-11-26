"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lightbulb, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import {
  practiceModes,
  type Question,
  type PracticeMode,
} from "@/lib/practice";
import {
  PRACTICE_STORAGE_KEY,
  freshSession,
  freshEntry,
  normalizeAnswer,
  submitEntry,
  decodeSessions,
  type Entry,
  type PracticeSession,
  type Outcome,
} from "@/lib/practice-session";

export function PracticeWorkspace({
  title,
  collection,
  slug,
  sessionKey,
  mode,
  questions,
}: {
  title: string;
  collection: string;
  slug: string;
  sessionKey: string;
  mode: PracticeMode;
  questions: Question[];
}) {
  const router = useRouter();
  const [session, setSession] = useState<PracticeSession>(() =>
    freshSession(
      sessionKey,
      questions.map((q) => q.id),
    ),
  );
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [storageAllowed, setStorageAllowed] = useState(true);
  const [conflict, setConflict] = useState(false);
  useEffect(() => {
    try {
      const saved = decodeSessions(localStorage.getItem(PRACTICE_STORAGE_KEY))[
        sessionKey
      ];
      if (
        saved &&
        JSON.stringify(saved.ids) === JSON.stringify(questions.map((q) => q.id))
      )
        setSession(saved);
    } catch {
      setStorageAllowed(false);
      setNotice(
        "本机记录暂不可读取。本次可继续练习；请回目录清除损坏记录后恢复保存。",
      );
    }
    setReady(true);
    const changed = (e: StorageEvent) => {
      if (e.key === PRACTICE_STORAGE_KEY) {
        setConflict(true);
        setNotice("另一个标签页更新了练习记录，请刷新后继续，避免覆盖。");
      }
    };
    addEventListener("storage", changed);
    return () => removeEventListener("storage", changed);
  }, [sessionKey, questions]);
  useEffect(() => {
    if (!ready || !storageAllowed || conflict || !questions.length) return;
    try {
      const all = decodeSessions(localStorage.getItem(PRACTICE_STORAGE_KEY));
      all[sessionKey] = session;
      const recent = Object.values(all)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 60);
      localStorage.setItem(
        PRACTICE_STORAGE_KEY,
        JSON.stringify(Object.fromEntries(recent.map((s) => [s.key, s]))),
      );
    } catch {
      setStorageAllowed(false);
      setNotice("浏览器存储不可用，本次记录仅保留在当前页面，刷新可能丢失。");
    }
  }, [session, ready, storageAllowed, conflict, sessionKey, questions.length]);
  const question = questions[session.position];
  const entry = question
    ? session.entries[question.id] || freshEntry()
    : freshEntry();
  const answered = Object.values(session.entries).filter((e) => e.first).length;
  const independent = Object.values(session.entries).filter(
    (e) => e.first?.outcome === "matched" && !e.first.assisted,
  ).length;
  function change(patch: Partial<Entry>) {
    if (!question || conflict) return;
    setSession((s) => ({
      ...s,
      updatedAt: new Date().toISOString(),
      entries: {
        ...s.entries,
        [question.id]: {
          ...(s.entries[question.id] || freshEntry()),
          ...patch,
        },
      },
    }));
  }
  function submit(outcome: Outcome) {
    if (!question || conflict) return;
    setSession((s) => ({
      ...s,
      updatedAt: new Date().toISOString(),
      entries: {
        ...s.entries,
        [question.id]: submitEntry(
          s.entries[question.id] || freshEntry(),
          outcome,
        ),
      },
    }));
  }
  function checkAnswer() {
    if (mode === "expression") {
      change({ reference: true });
      return;
    }
    submit(
      question.answers.some(
        (a) => normalizeAnswer(a) === normalizeAnswer(entry.draft),
      )
        ? "matched"
        : "unmatched",
    );
  }
  const sourceHref = `/explore/${collection}/${slug}${mode === "contrast" ? "" : ""}`;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) router.push("/practice");
      }}
    >
      <DialogContent
        fullPage
        showCloseButton={false}
        className="practice-workspace"
      >
        <header className="practice-workspace-header">
          <Button variant="ghost" onClick={() => router.push("/practice")}>
            <ArrowLeft data-icon="inline-start" />
            语境应用
          </Button>
          <div>
            <DialogTitle asChild>
              <h1>{practiceModes[mode].title}</h1>
            </DialogTitle>
            <DialogDescription>{title}</DialogDescription>
          </div>
          <Button variant="outline" asChild>
            <Link prefetch={false} href={sourceHref}>
              <BookOpen data-icon="inline-start" />
              回看图解
            </Link>
          </Button>
        </header>
        <div className="practice-workspace-main">
          {notice && (
            <Alert>
              <AlertTitle>本机记录提示</AlertTitle>
              <AlertDescription>
                <p>{notice}</p>
                {conflict && (
                  <Button variant="outline" onClick={() => location.reload()}>
                    刷新记录
                  </Button>
                )}
              </AlertDescription>
            </Alert>
          )}
          {!ready ? (
            <p role="status">正在读取本机记录…</p>
          ) : !questions.length ? (
            <section className="practice-question">
              <h2>本课辨析题正在准备</h2>
              <p>可以先做本课语境填空或短句表达。</p>
              <div className="flex gap-3">
                <Button asChild>
                  <Link href={`?mode=cloze`}>语境填空</Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href={`?mode=expression`}>短句表达</Link>
                </Button>
              </div>
            </section>
          ) : !question ? (
            <section className="practice-question practice-complete">
              <p>本轮练习已结束</p>
              <h2>把词带回语境，再看一次。</h2>
              <p>
                {answered} 题已有记录
                {mode !== "expression" && ` · 首次无提示匹配 ${independent} 题`}
              </p>
              <p>提示后完成、查看参考和自主对照分别记录，不作为掌握度。</p>
              <div className="flex flex-wrap gap-3">
                <Button
                  onClick={() =>
                    setSession(
                      freshSession(
                        sessionKey,
                        questions.map((q) => q.id),
                      ),
                    )
                  }
                >
                  重新练习本课
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/practice">选择其他主题</Link>
                </Button>
              </div>
            </section>
          ) : (
            <>
              <div className="practice-progress">
                <span>
                  第 {session.position + 1} / {questions.length} 题
                </span>
                <progress
                  value={session.position}
                  max={questions.length}
                  aria-label="本轮进度"
                />
                <span>{storageAllowed ? "本机保存" : "仅本页保留"}</span>
              </div>
              <section className="practice-question">
                <p className="practice-instruction">
                  {mode === "cloze"
                    ? "请用本课学过的词填写空格。"
                    : mode === "contrast"
                      ? "读懂情境，再比较选项。"
                      : "先写自己的句子，再看参考表达。"}
                </p>
                <h2
                  className="practice-prompt"
                  lang={mode === "expression" ? "zh-CN" : "en"}
                >
                  {question.prompt}
                </h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (entry.draft.trim() && !entry.feedback && !conflict)
                      checkAnswer();
                  }}
                >
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="practice-answer">
                        {mode === "expression" ? "你的英语句子" : "你的答案"}
                      </FieldLabel>
                      {mode === "contrast" ? (
                        <fieldset className="practice-options">
                          <legend className="sr-only">选择符合情境的词</legend>
                          {question.options?.map((option) => (
                            <label key={option}>
                              <input
                                type="radio"
                                name="answer"
                                value={option}
                                checked={entry.draft === option}
                                disabled={entry.feedback || conflict}
                                onChange={() => change({ draft: option })}
                              />
                              <span lang="en">{option}</span>
                            </label>
                          ))}
                        </fieldset>
                      ) : mode === "expression" ? (
                        <textarea
                          id="practice-answer"
                          value={entry.draft}
                          maxLength={1200}
                          rows={4}
                          disabled={entry.feedback || conflict}
                          onChange={(e) => change({ draft: e.target.value })}
                          placeholder="Write your sentence here…"
                        />
                      ) : (
                        <Input
                          id="practice-answer"
                          autoComplete="off"
                          spellCheck={false}
                          value={entry.draft}
                          maxLength={120}
                          disabled={entry.feedback || conflict}
                          onChange={(e) => change({ draft: e.target.value })}
                          placeholder="填写本课词汇"
                        />
                      )}
                    </Field>
                  </FieldGroup>
                  {!entry.feedback && (
                    <div className="practice-answer-actions">
                      <Button
                        type="submit"
                        disabled={!entry.draft.trim() || conflict}
                      >
                        {mode === "expression" ? "对照参考表达" : "核对答案"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={conflict}
                        onClick={() => change({ hint: true })}
                      >
                        <Lightbulb data-icon="inline-start" />
                        需要提示
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={conflict}
                        onClick={() => {
                          change({ reference: true });
                          submit("revealed");
                        }}
                      >
                        直接看参考
                      </Button>
                    </div>
                  )}
                </form>
                {entry.hint && !entry.feedback && (
                  <p className="practice-hint" role="status">
                    {question.hint}
                  </p>
                )}
                {(entry.feedback || entry.reference) && (
                  <section
                    className="practice-feedback"
                    aria-label="作答反馈"
                    aria-live="polite"
                    data-outcome={entry.latest}
                  >
                    <h3>
                      {entry.latest === "matched"
                        ? "与本课参考词匹配"
                        : entry.latest === "unmatched"
                          ? "暂未匹配本课参考词"
                          : entry.latest === "self"
                            ? "已完成自主对照"
                            : entry.latest === "revealed"
                              ? "已查看参考，计为使用提示"
                              : "对照你的表达"}
                    </h3>
                    {mode !== "expression" && (
                      <p>
                        参考词：
                        <strong lang="en">
                          {question.answers.join(" / ")}
                        </strong>
                      </p>
                    )}
                    <p>{question.explanation}</p>
                    <blockquote>
                      <p lang="en">{question.example}</p>
                      <p>{question.exampleZh}</p>
                    </blockquote>
                    {entry.first && (
                      <p className="practice-first-result">
                        首次记录：{entry.first.answer || "未作答，直接查看参考"}
                        {entry.first.assisted
                          ? " · 使用过提示或参考"
                          : " · 未使用提示"}
                        ；后续重试不会改写首次记录。
                      </p>
                    )}
                    <details>
                      <summary>词义来源</summary>
                      <ul>
                        {question.evidence.map((url) => (
                          <li key={url}>
                            <a href={url} target="_blank" rel="noreferrer">
                              {new URL(url).hostname}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </details>
                    <div className="flex flex-wrap gap-3">
                      {mode === "expression" && !entry.feedback ? (
                        <Button
                          disabled={conflict}
                          onClick={() => submit("self")}
                        >
                          我已对照参考表达
                        </Button>
                      ) : (
                        <>
                          <Button
                            disabled={conflict}
                            onClick={() =>
                              setSession((s) => ({
                                ...s,
                                position: s.position + 1,
                                updatedAt: new Date().toISOString(),
                              }))
                            }
                          >
                            {session.position + 1 === questions.length
                              ? "查看本轮记录"
                              : "下一题"}
                          </Button>
                          {entry.latest === "unmatched" && (
                            <Button
                              variant="outline"
                              disabled={conflict}
                              onClick={() =>
                                change({ feedback: false, reference: true })
                              }
                            >
                              再试一次
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </section>
                )}
              </section>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

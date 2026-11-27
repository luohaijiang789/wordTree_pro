"use client";
import Link from "next/link";
import { DialogueMessage, SceneBackdrop } from "./dialogue-scene";
import { sceneFor } from "@/lib/dialogue-scenes";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Volume2,
  Square,
  Check,
  MessageCircle,
  Settings2,
  BookOpen,
  Headphones,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  DIALOGUE_STORAGE,
  fill,
  parseDialogues,
  roundKey,
  type Bi,
  type DailyCourse,
  type DailyPath,
  type DialogueRound,
  type DialogueStore,
} from "@/lib/dialogues";

export function DialogueWorkspace({
  course,
  disclosure,
}: {
  course: DailyCourse;
  disclosure: string;
}) {
  const [pathId, setPath] = useState(course.paths[0].id),
    [roleId, setRole] = useState(course.roles[0].id),
    [values, setValues] = useState<Record<string, string>>(() =>
      Object.fromEntries(course.slots.map((s) => [s.id, s.options[0].id])),
    );
  const [chinese, setChinese] = useState(true),
    [audioMessage, setAudioMessage] = useState(""),
    [rate, setRate] = useState(0.85);
  const [step, setStep] = useState("read");
  const [pair, setPair] = useState(0);
  const [speaker, setSpeaker] = useState<string | null>(null);
  const scene = sceneFor(course.id);
  const path = course.paths.find((p) => p.id === pathId)!;
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const speaking = useRef(false);
  const speechRun = useRef(0);
  function stop() {
    speaking.current = false;
    setSpeaker(null);
    setAudioMessage("");
    speechRun.current += 1;
    if (typeof window !== "undefined" && "speechSynthesis" in window)
      window.speechSynthesis.cancel();
  }
  useEffect(() => {
    stop();
    setPair(0);
    return stop;
  }, [pathId, roleId, values]);
  const text = (s: string, lang: "en" | "zh" = "en") =>
    fill(s, course, values, lang);
  function speak(lines: string[], roles?: string[]) {
    stop();
    if (
      !("speechSynthesis" in window) ||
      !("SpeechSynthesisUtterance" in window)
    ) {
      setAudioMessage("此设备不支持朗读。可以阅读文本或自行跟读。");
      return;
    }
    speaking.current = true;
    const run = speechRun.current;
    setAudioMessage("设备合成朗读中；可随时停止。");
    let n = 0;
    const next = () => {
      if (!speaking.current || run !== speechRun.current) return;
      if (n >= lines.length) {
        speaking.current = false;
        setSpeaker(null);
        setAudioMessage("朗读结束。");
        return;
      }
      setSpeaker(
        roles?.[n] ||
          path.turns.find((t) => text(t.line.en) === lines[n])?.role ||
          null,
      );
      const u = new SpeechSynthesisUtterance(lines[n++]);
      u.lang = "en-GB";
      u.rate = rate;
      u.onend = next;
      u.onerror = () => {
        if (run !== speechRun.current) return;
        speaking.current = false;
        setSpeaker(null);
        setAudioMessage("设备朗读不可用，请阅读文本。");
      };
      window.speechSynthesis.speak(u);
    };
    next();
  }
  const bi = (v: Bi) => (
    <>
      <p lang="en">{text(v.en)}</p>
      {chinese && <p className="daily-translation">{text(v.zh, "zh")}</p>}
    </>
  );
  const relevant = JSON.stringify([
    path,
    course.roles.find((r) => r.id === roleId),
  ]);
  const pairTurns = path.turns.slice(pair * 2, pair * 2 + 2);
  const pairs = Math.ceil(path.turns.length / 2);
  return (
    <article className="dialogue-workspace dialogue-in-scene">
      <SceneBackdrop scene={scene} />
      <header className="dialogue-topline">
        <Link href="/concepts" aria-label="返回全部日常场景">
          <ArrowLeft aria-hidden />
          场景
        </Link>
        <h1>{course.title}</h1>
        <a className="dialogue-picture-link" href={scene.pictureHref}>
          看图认词 · {scene.label}
          <ArrowRight aria-hidden />
        </a>
      </header>
      <div className="dialogue-task">
        <span>本次任务</span>
        <p>{path.outcome}</p>
      </div>
      <Tabs
        value={step}
        onValueChange={(v) => {
          stop();
          setStep(v);
        }}
        className="dialogue-tabs"
      >
        <div className="dialogue-stepbar">
          <TabsList aria-label="场景学习步骤">
            <TabsTrigger disabled={!hydrated} value="read">
              1 听读对话
            </TabsTrigger>
            <TabsTrigger disabled={!hydrated} value="role">
              2 角色练习
            </TabsTrigger>
            <TabsTrigger disabled={!hydrated} value="transfer">
              3 换条件表达
            </TabsTrigger>
          </TabsList>
          <details className="dialogue-settings">
            <summary>
              <Settings2 aria-hidden />
              调整场景
            </summary>
            <FieldGroup className="dialogue-controls">
              <Field>
                <FieldLabel htmlFor="dialogue-path">对话路径</FieldLabel>
                <select
                  disabled={!hydrated}
                  id="dialogue-path"
                  value={pathId}
                  onChange={(e) => setPath(e.target.value)}
                >
                  {course.paths.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="dialogue-role">我来扮演</FieldLabel>
                <select
                  disabled={!hydrated}
                  id="dialogue-role"
                  value={roleId}
                  onChange={(e) => setRole(e.target.value)}
                >
                  {course.roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label.zh} · {r.label.en}
                    </option>
                  ))}
                </select>
              </Field>
              {course.slots
                .filter((s) => relevant.includes(`{${s.id}}`))
                .map((s) => (
                  <Field key={s.id}>
                    <FieldLabel htmlFor={`slot-${s.id}`}>{s.label}</FieldLabel>
                    <select
                      disabled={!hydrated}
                      id={`slot-${s.id}`}
                      value={values[s.id]}
                      onChange={(e) =>
                        setValues((v) => ({ ...v, [s.id]: e.target.value }))
                      }
                    >
                      {s.options.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.zh} · {o.en}
                        </option>
                      ))}
                    </select>
                  </Field>
                ))}
            </FieldGroup>
            <p>切换条件会打开另一组练习记录，已提交的首次作答保留。</p>
          </details>
        </div>
        <div className="dialogue-content">
          <div className="dialogue-utility">
            <span>
              {path.title} · 我是
              {course.roles.find((r) => r.id === roleId)?.label.zh}
            </span>
            <label>
              <input
                type="checkbox"
                checked={chinese}
                onChange={(e) => setChinese(e.target.checked)}
              />
              显示中文
            </label>
            <details className="dialogue-audio-options">
              <summary>朗读设置</summary>
              <label>
                朗读速度
                <select
                  aria-label="朗读速度"
                  value={rate}
                  onChange={(e) => {
                    stop();
                    setRate(Number(e.target.value));
                  }}
                >
                  <option value={0.7}>慢速</option>
                  <option value={0.85}>舒缓</option>
                  <option value={1}>正常</option>
                </select>
              </label>
              <Button
                size="sm"
                variant="outline"
                onClick={() => speak(path.turns.map((t) => text(t.line.en)))}
              >
                朗读整段
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  stop();
                  setAudioMessage("朗读已停止。");
                }}
              >
                停止
              </Button>
            </details>
          </div>
          <p className="dialogue-audio-status" role="status">
            {audioMessage}
          </p>
          <TabsContent value="read">
            <section
              className="dialogue-reader dialogue-stage"
              aria-label="分段听读"
            >
              <div className="dialogue-reader-heading">
                <div>
                  <p className="dialogue-kicker">A LITTLE CONVERSATION</p>
                  <h2>听听他们怎么说</h2>
                </div>
                <span aria-live="polite">
                  第 {pair + 1} / {pairs} 段
                </span>
              </div>
              <div className="dialogue-pair" aria-live="polite">
                {pairTurns.map((t) => (
                  <DialogueMessage
                    key={t.id}
                    className="dialogue-line"
                    course={course}
                    roleId={t.role}
                    learnerRole={roleId}
                    speaking={speaker === t.role}
                    onSpeak={() => speak([text(t.line.en)], [t.role])}
                  >
                    {t.stage && (
                      <p className="dialogue-stage">{text(t.stage.zh, "zh")}</p>
                    )}
                    {bi(t.line)}
                  </DialogueMessage>
                ))}
              </div>
              <div className="dialogue-reader-actions">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!hydrated}
                  onClick={() =>
                    speak(
                      pairTurns.map((t) => text(t.line.en)),
                      pairTurns.map((t) => t.role),
                    )
                  }
                >
                  <Headphones data-icon="inline-start" />
                  听这一段
                </Button>
                <div className="dialogue-pager">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="上一段"
                    disabled={pair === 0}
                    onClick={() => {
                      stop();
                      setPair((p) => p - 1);
                    }}
                  >
                    <ArrowLeft aria-hidden />
                  </Button>
                  <span>
                    {pair + 1} / {pairs}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!hydrated}
                    onClick={() => {
                      stop();
                      if (pair < pairs - 1) setPair((p) => p + 1);
                      else setStep("role");
                    }}
                  >
                    {pair < pairs - 1 ? "下一段" : "我来接话"}
                    <ArrowRight data-icon="inline-end" />
                  </Button>
                </div>
              </div>
            </section>
            <div className="dialogue-reference-grid">
              <details className="dialogue-reference">
                <summary>
                  <BookOpen aria-hidden />
                  完整对话 · {path.turns.length} 轮
                </summary>
                <section className="dialogue-transcript" aria-label="双语对话">
                  {path.turns.map((t) => (
                    <div className="dialogue-turn" key={t.id}>
                      <small>
                        {course.roles.find((r) => r.id === t.role)?.label.zh}
                      </small>
                      {bi(t.line)}
                    </div>
                  ))}
                </section>
              </details>
              <details className="dialogue-reference">
                <summary>表达锦囊 · {course.phrases.length} 句</summary>
                <aside className="dialogue-phrasebank">
                  {course.phrases.map((p) => (
                    <div key={p.expression.en}>
                      {bi(p.expression)}
                      <small>{p.use}</small>
                    </div>
                  ))}
                  <h3>沟通提醒</h3>
                  {course.notes.map((n) => (
                    <p key={n}>{n}</p>
                  ))}
                </aside>
              </details>
            </div>
          </TabsContent>
          <Round
            key={roundKey(course, path, roleId, values)}
            course={course}
            path={path}
            roleId={roleId}
            sessionKey={roundKey(course, path, roleId, values)}
            text={text}
            bi={bi}
            speak={speak}
            onTransfer={() => setStep("transfer")}
          />
        </div>
      </Tabs>
      <details className="daily-details dialogue-source">
        <summary>课程来源与本机记录说明</summary>
        <p>{disclosure}</p>
        <p>
          对话与译文为原创虚构范例。设备合成朗读；口头尝试为自报，输入与口语不自动评分。项目来源核对不等于专家认证。
        </p>
        <p>
          人物：
          <a href="https://www.openpeeps.com/" target="_blank" rel="noreferrer">
            Open Peeps · Pablo Stanley · CC0
          </a>
          。背景复用本项目看图场景；插画只用于语境氛围，不表示真人或真实发音。
        </p>
        <ul>
          {course.evidence.map((url) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer">
                {new URL(url).hostname} · {url.split("/").pop()}
              </a>
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}

function Round({
  course,
  path,
  roleId,
  sessionKey,
  text,
  bi,
  speak,
  onTransfer,
}: {
  course: DailyCourse;
  path: DailyPath;
  roleId: string;
  sessionKey: string;
  text: (s: string, lang?: "en" | "zh") => string;
  bi: (s: Bi) => React.ReactNode;
  speak: (s: string[]) => void;
  onTransfer: () => void;
}) {
  const empty = (): DialogueRound => ({
    course: course.id,
    position: 0,
    attempts: {},
    updated: new Date().toISOString(),
  });
  const [round, setRound] = useState<DialogueRound>(empty),
    [ready, setReady] = useState(false),
    [notice, setNotice] = useState(""),
    [frozen, setFrozen] = useState(false),
    [draft, setDraft] = useState(""),
    [oral, setOral] = useState(false),
    [transfer, setTransfer] = useState(""),
    [hint, setHint] = useState(false),
    [resetConfirm, setResetConfirm] = useState(false);
  const baseline = useRef<string | null>(null),
    store = useRef<DialogueStore>({ version: 1, rounds: {} }),
    memory = useRef(false);
  const role = course.roles.find((r) => r.id === roleId)!;
  const turns = path.turns.filter((t) => t.role === roleId);
  const turn = turns[round.position];
  const attempt = turn ? round.attempts[turn.id] : undefined;
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DIALOGUE_STORAGE);
      store.current = parseDialogues(raw);
      baseline.current = raw;
      const saved = store.current.rounds[sessionKey];
      if (saved) {
        const allowed = new Set(turns.map((t) => t.id));
        if (
          saved.course !== course.id ||
          saved.position >= turns.length ||
          Object.keys(saved.attempts).some((id) => !allowed.has(id)) ||
          (saved.response &&
            !path.check.options.some((o) => o.id === saved.response))
        )
          throw Error("Outdated round");
        setRound(saved);
        setNotice("已恢复本机这组条件的练习记录。");
      }
    } catch {
      memory.current = true;
      setNotice(
        "本机记录损坏或存储不可用，本轮仅保存在当前页面。原记录未覆盖。",
      );
    }
    setReady(true);
    const changed = (e: StorageEvent) => {
      if (e.key === DIALOGUE_STORAGE || e.key === null) {
        setFrozen(true);
        setNotice("另一标签页更改了记录。当前练习已暂停；重新载入后继续。");
      }
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
    // A keyed Round is recreated for every course, role, path and substitution choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);
  function save(next: DialogueRound) {
    if (!ready || frozen) return;
    next = { ...next, updated: new Date().toISOString() };
    if (!memory.current) {
      try {
        if (localStorage.getItem(DIALOGUE_STORAGE) !== baseline.current) {
          setFrozen(true);
          setNotice("其他页面修改了记录，请重新载入后继续。");
          return;
        }
        const updated = {
          version: 1 as const,
          rounds: { ...store.current.rounds, [sessionKey]: next },
        };
        const raw = JSON.stringify(updated);
        localStorage.setItem(DIALOGUE_STORAGE, raw);
        baseline.current = raw;
        store.current = updated;
      } catch {
        memory.current = true;
        setNotice("无法写入本机存储，本轮只在当前页面保留。");
      }
    }
    setRound(next);
  }
  function checkTurn(label: string, checked: boolean) {
    if (!turn || !attempt) return;
    save({
      ...round,
      attempts: {
        ...round.attempts,
        [turn.id]: {
          ...attempt,
          checks: checked
            ? [...attempt.checks.filter((c) => c !== label), label]
            : attempt.checks.filter((c) => c !== label),
        },
      },
    });
  }
  const disabled = !ready || frozen;
  return (
    <>
      <div className="dialogue-storage-status" role="status">
        {notice}
      </div>
      {frozen && (
        <Button onClick={() => window.location.reload()}>重新载入记录</Button>
      )}
      <TabsContent value="role">
        <section className="dialogue-practice">
          <div className="daily-section-heading">
            <h2>
              <MessageCircle aria-hidden />
              现在由你来接话
            </h2>
            <span>
              {round.position + 1} / {turns.length} 次回应
            </span>
          </div>
          <p>
            <strong>你的角色：{role.label.zh}</strong> · {role.goal}
          </p>
          <p className="daily-muted">
            先自己说或写，再看参考。这里不录音，自由表达不自动评分。
          </p>
          {turn && (
            <>
              <div className="dialogue-cue scene-cue">
                <DialogueMessage
                  course={course}
                  roleId={course.roles.find((r) => r.id !== roleId)!.id}
                  learnerRole={roleId}
                  onSpeak={
                    path.turns.indexOf(turn) > 0
                      ? () => {
                          const prior =
                            path.turns[path.turns.indexOf(turn) - 1];
                          speak([text(prior.line.en)]);
                        }
                      : undefined
                  }
                >
                  <small>
                    {path.turns.indexOf(turn) > 0
                      ? "对方刚才说"
                      : "场景开始 · 由你先开口"}
                  </small>
                  {(() => {
                    const prior = path.turns[path.turns.indexOf(turn) - 1];
                    return prior ? (
                      bi(prior.line)
                    ) : (
                      <p>{text(path.situation.zh, "zh")}</p>
                    );
                  })()}
                  {turn.stage && (
                    <p className="dialogue-stage">
                      {text(turn.stage.zh, "zh")}
                    </p>
                  )}
                </DialogueMessage>
              </div>
              <DialogueMessage
                className="scene-compose"
                course={course}
                roleId={roleId}
                learnerRole={roleId}
              >
                {!attempt ? (
                  <>
                    <label htmlFor="role-draft">你的英语回应</label>
                    <Textarea
                      id="role-draft"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      maxLength={3000}
                      disabled={disabled}
                      placeholder="先自己表达，再看参考。可以有不同的正确说法。"
                    />
                    <label className="dialogue-check">
                      <input
                        type="checkbox"
                        checked={oral}
                        onChange={(e) => setOral(e.target.checked)}
                        disabled={disabled}
                      />
                      我已口头作答（自报，无录音）
                    </label>
                    <div className="daily-actions">
                      <Button
                        disabled={disabled || (!draft.trim() && !oral)}
                        onClick={() =>
                          save({
                            ...round,
                            attempts: {
                              ...round.attempts,
                              [turn.id]: {
                                first: draft.trim(),
                                spoken: oral,
                                hint,
                                revealed: true,
                                checks: [],
                              },
                            },
                          })
                        }
                      >
                        保留首次作答，查看参考
                      </Button>
                      <Button
                        variant="outline"
                        disabled={disabled}
                        onClick={() => setHint(true)}
                      >
                        需要提示
                      </Button>
                    </div>
                    {hint && <p role="status">{text(turn.hint, "zh")}</p>}
                  </>
                ) : (
                  <div className="dialogue-feedback">
                    <p>
                      <strong>你的首次作答：</strong>
                      {attempt.first || "已自报口头作答"}
                      {attempt.spoken && attempt.first
                        ? "（也进行了口头练习）"
                        : ""}
                    </p>
                    <p>
                      {attempt.hint
                        ? "本次使用过提示。"
                        : "本次查看参考前未使用提示。"}
                      自由表达未自动判分。
                    </p>
                    <h3>一种自然的说法</h3>
                    {bi(turn.line)}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => speak([text(turn.line.en)])}
                    >
                      <Volume2 aria-hidden />
                      听参考
                    </Button>
                    {turn.alternatives.map((a) => (
                      <div key={a.en}>
                        <small>也可以说</small>
                        {bi(a)}
                      </div>
                    ))}
                    <h3>对照你的表达，自查沟通任务</h3>
                    {turn.checks.map((c) => (
                      <label className="dialogue-check" key={c}>
                        <input
                          type="checkbox"
                          checked={attempt.checks.includes(c)}
                          disabled={disabled}
                          onChange={(e) => checkTurn(c, e.target.checked)}
                        />
                        {text(c, "zh")}
                      </label>
                    ))}
                    <p role="status">
                      {attempt.checks.length === turn.checks.length
                        ? "你已自查本轮任务；这是一条练习记录，不代表自动评分或掌握。"
                        : "还需自查：" +
                          turn.checks
                            .filter((c) => !attempt.checks.includes(c))
                            .map((c) => text(c, "zh"))
                            .join("；")}
                    </p>
                    <Button
                      disabled={disabled || round.position === turns.length - 1}
                      onClick={() => {
                        save({ ...round, position: round.position + 1 });
                        setDraft("");
                        setOral(false);
                        setHint(false);
                      }}
                    >
                      下一次回应
                    </Button>
                    {round.position === turns.length - 1 && (
                      <>
                        <p>
                          已到本角色最后一轮。完成自查后，可以换条件自己表达。
                        </p>
                        <Button onClick={onTransfer} disabled={disabled}>
                          换个条件，自己表达
                          <ArrowRight data-icon="inline-end" />
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </DialogueMessage>
            </>
          )}
          <details className="dialogue-response-check">
            <summary>练一练：遇到变化怎么回应？</summary>
            <h3>遇到变化，怎么接得更合适？</h3>
            {bi(path.check.prompt)}
            {path.check.options.map((o) => (
              <Button
                className="dialogue-option"
                key={o.id}
                variant={round.response === o.id ? "secondary" : "outline"}
                disabled={disabled || !!round.response}
                onClick={() => save({ ...round, response: o.id })}
              >
                {text(o.text.en)}
                {round.response === o.id && <Check aria-hidden />}
              </Button>
            ))}
            {round.response && (
              <div role="status">
                <strong>
                  {round.response === path.check.answer
                    ? "参考选项与你的选择一致。"
                    : "这次选择还不能完成这个沟通任务。"}
                </strong>
                {path.check.options.map((o) => (
                  <p key={o.id}>
                    <b>{text(o.text.en)}</b>：{text(o.feedback, "zh")}
                  </p>
                ))}
                <p>此反馈仅针对这道情境判断，不评价你的自由表达。</p>
              </div>
            )}
          </details>
          <div className="daily-actions">
            {resetConfirm ? (
              <>
                <p>
                  清除这组条件的首次作答并重练？其他角色、路径和条件的记录保留。
                </p>
                <Button
                  variant="destructive"
                  disabled={disabled}
                  onClick={() => {
                    save(empty());
                    setDraft("");
                    setOral(false);
                    setHint(false);
                    setTransfer("");
                    setResetConfirm(false);
                  }}
                >
                  确认重新练习
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setResetConfirm(false)}
                >
                  取消
                </Button>
              </>
            ) : (
              <Button
                variant="outline"
                disabled={disabled}
                onClick={() => setResetConfirm(true)}
              >
                重新练习这组条件
              </Button>
            )}
          </div>
        </section>
      </TabsContent>
      <TabsContent value="transfer">
        <section className="dialogue-practice">
          <h2>离开原台词，换个条件说清楚</h2>
          <p>
            仍然扮演{role.label.zh}。用 2–4
            句英语完成下面的新任务；可以先开口，再写下关键表达。
          </p>
          <div className="dialogue-cue">{bi(role.transfer)}</div>
          {!round.transfer ? (
            <>
              <label htmlFor="transfer-draft">你的新表达</label>
              <Textarea
                id="transfer-draft"
                value={transfer}
                onChange={(e) => setTransfer(e.target.value)}
                maxLength={3000}
                disabled={disabled}
              />
              <Button
                disabled={disabled || !transfer.trim()}
                onClick={() =>
                  save({
                    ...round,
                    transfer: {
                      first: transfer.trim(),
                      revealed: true,
                      checks: [],
                    },
                  })
                }
              >
                保留表达，对照参考
              </Button>
            </>
          ) : (
            <div className="dialogue-feedback">
              <p>
                <strong>你的首次表达：</strong>
                {round.transfer.first}
              </p>
              <h3>参考表达 · 不是唯一答案</h3>
              {bi(role.model)}
              {role.checks.map((c) => (
                <label className="dialogue-check" key={c}>
                  <input
                    type="checkbox"
                    checked={round.transfer!.checks.includes(c)}
                    disabled={disabled}
                    onChange={(e) => {
                      const current = round.transfer!;
                      save({
                        ...round,
                        transfer: {
                          ...current,
                          checks: e.target.checked
                            ? [...current.checks.filter((v) => v !== c), c]
                            : current.checks.filter((v) => v !== c),
                        },
                      });
                    }}
                  />
                  {text(c, "zh")}
                </label>
              ))}
              <p role="status">
                已自查 {round.transfer.checks.length}/{role.checks.length}{" "}
                项；内容没有自动判分。
              </p>
              <p>
                回到场景设置，换角色或细节再试。之后重新回忆并表达一次，观察哪里还需要帮助。
              </p>
            </div>
          )}
        </section>
      </TabsContent>
    </>
  );
}

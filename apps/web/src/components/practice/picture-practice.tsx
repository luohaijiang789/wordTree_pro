"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Lesson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SceneViewport } from "@/components/learning/scene-viewport";
import {
  PRACTICE_STORAGE_KEY,
  decodeSessions,
  freshEntry,
  freshSession,
  placePictureWord,
  shuffledPictureIds,
  validPictureOrder,
  type PracticeSession,
} from "@/lib/practice-session";

type Round = PracticeSession & { poolOrder?: string[] };
export function PicturePractice({ lesson }: { lesson: Lesson }) {
  const router = useRouter();
  const words = lesson.diagram.nodes.map(
    (node) =>
      lesson.words.find(
        (word) => word.word.toLowerCase() === node.word.toLowerCase(),
      )!,
  );
  const valid = words.length > 0 && words.every(Boolean);
  const ids = valid ? words.map((word) => String(word.id)) : [];
  const sessionKey = `${lesson.id}:picture:v1`;
  const [session, setSession] = useState<Round>(() =>
    freshSession(sessionKey, ids),
  );
  const [ready, setReady] = useState(false);
  const [storageAllowed, setStorageAllowed] = useState(true);
  const [conflict, setConflict] = useState(false);
  const [notice, setNotice] = useState("");
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState(-1);
  const [feedback, setFeedback] = useState<{
    target: number;
    source?: string;
    correct?: boolean;
  } | null>(null);
  const [failed, setFailed] = useState(false);
  const [imageKey, setImageKey] = useState(0);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [ghost, setGhost] = useState<{
    x: number;
    y: number;
    word: string;
  } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const touch = useRef<{
    id: string;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const ignoreClick = useRef(0);
  const idsKey = JSON.stringify(ids);
  useEffect(() => {
    try {
      const saved = decodeSessions(localStorage.getItem(PRACTICE_STORAGE_KEY))[
        sessionKey
      ] as Round | undefined;
      if (saved && JSON.stringify(saved.ids) === idsKey) {
        if (!validPictureOrder(saved.poolOrder, ids))
          throw new Error("Invalid picture order");
        setSession(saved);
      } else
        setSession({
          ...freshSession(sessionKey, ids),
          poolOrder: shuffledPictureIds(ids),
        });
    } catch {
      setStorageAllowed(false);
      setSession({
        ...freshSession(sessionKey, ids),
        poolOrder: shuffledPictureIds(ids),
      });
      setNotice(
        "本机记录不可读取，本次仍可练习；请回练习目录清除损坏记录后恢复保存。",
      );
    }
    setReady(true);
    const changed = (event: StorageEvent) => {
      if (event.key === PRACTICE_STORAGE_KEY || event.key === null) {
        setConflict(true);
        setNotice("其他标签页已更新记录，请刷新后继续，避免覆盖。");
      }
    };
    addEventListener("storage", changed);
    return () => removeEventListener("storage", changed);
    // Stable course identity and ID list; never reshuffle on a placement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey, idsKey]);
  useEffect(() => {
    if (!ready || !storageAllowed || conflict || !valid) return;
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
      setNotice("存储不可用，本次记录仅留在当前页面。");
    }
  }, [session, ready, storageAllowed, conflict, sessionKey, valid]);
  const blocked = !ready || conflict || failed || !valid;
  const solved = ids.filter(
    (id) => session.entries[id]?.latest === "matched",
  ).length;
  const independent = ids.filter(
    (id) =>
      session.entries[id]?.first?.outcome === "matched" &&
      !session.entries[id]?.first?.assisted,
  ).length;
  function place(index: number, source: string) {
    const target = ids[index];
    if (
      blocked ||
      !target ||
      !ids.includes(source) ||
      session.entries[target]?.latest === "matched" ||
      session.entries[source]?.latest === "matched"
    )
      return;
    setSession((s) => placePictureWord(s, target, source));
    setSelectedSlot(index);
    setFeedback({ target: index, source, correct: target === source });
    setSelectedWord(null);
  }
  function hint() {
    if (
      blocked ||
      selectedSlot < 0 ||
      session.entries[ids[selectedSlot]]?.latest === "matched"
    )
      return;
    const id = ids[selectedSlot];
    setSession((s) => ({
      ...s,
      updatedAt: new Date().toISOString(),
      entries: {
        ...s.entries,
        [id]: { ...(s.entries[id] || freshEntry()), hint: true },
      },
    }));
    setFeedback({ target: selectedSlot });
  }
  const targetWord = feedback && words[feedback.target];
  const sourceWord =
    feedback?.source &&
    words.find((word) => String(word.id) === feedback.source);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open)
          router.push(`/explore/${lesson.collection_id}/${lesson.slug}`);
      }}
    >
      <DialogContent
        fullPage
        showCloseButton={false}
        className="picture-practice"
        ref={root}
      >
        <header className="picture-practice-header">
          <div>
            <DialogTitle>{lesson.title} · 看图配对</DialogTitle>
            <DialogDescription>
              将单词拖到图中空位；也可点选单词，再点空位。键盘用 Tab 与 Enter。
            </DialogDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/explore/${lesson.collection_id}/${lesson.slug}`}>
                返回图解
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={blocked}
              onClick={() => setConfirmRestart(true)}
            >
              重新练习
            </Button>
          </div>
        </header>
        {notice && (
          <Alert>
            <AlertTitle>本机记录</AlertTitle>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}
        {confirmRestart && (
          <div className="picture-restart">
            <p>重新开始会替换本课本机配对记录。</p>
            <Button
              disabled={blocked}
              onClick={() => {
                setSession({
                  ...freshSession(sessionKey, ids),
                  poolOrder: shuffledPictureIds(ids),
                });
                setFeedback(null);
                setSelectedSlot(-1);
                setSelectedWord(null);
                setConfirmRestart(false);
              }}
            >
              确认重新开始
            </Button>
            <Button variant="ghost" onClick={() => setConfirmRestart(false)}>
              取消
            </Button>
          </div>
        )}
        <div className="picture-practice-body">
          <div className="picture-practice-canvas">
            <SceneViewport
              key={imageKey}
              lesson={lesson}
              selected={selectedSlot}
              onSelect={setSelectedSlot}
              hideChinese
              minimumZoom={0.8}
              onImageFailure={() => setFailed(true)}
              renderNode={(index, style, className) => {
                const entry = session.entries[ids[index]];
                const matched = entry?.latest === "matched";
                const wrong =
                  feedback?.target === index && feedback.correct === false;
                return (
                  <button
                    key={ids[index]}
                    type="button"
                    className={`${className} picture-slot`}
                    style={style}
                    data-picture-slot={index}
                    data-state={matched ? "correct" : wrong ? "wrong" : "blank"}
                    aria-label={`位置 ${index + 1}，${matched ? `已配对 ${words[index].word}` : "未填写"}`}
                    aria-pressed={selectedSlot === index}
                    disabled={blocked || matched}
                    onDragOver={(event) => {
                      if (!blocked && !matched) {
                        event.preventDefault();
                        event.dataTransfer.dropEffect = "move";
                      }
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      place(index, event.dataTransfer.getData("text/plain"));
                    }}
                    onClick={() => {
                      setSelectedSlot(index);
                      if (selectedWord) place(index, selectedWord);
                    }}
                  >
                    <span>{matched ? "✓" : wrong ? "×" : index + 1}</span>
                    <strong lang="en">
                      {matched ? words[index].word : "____"}
                    </strong>
                  </button>
                );
              }}
            />
            {failed && (
              <div className="picture-image-error">
                <p>图片加载失败，已暂停作答。请重新加载图片后继续。</p>
                <Button
                  variant="outline"
                  onClick={() => {
                    setFailed(false);
                    setImageKey((k) => k + 1);
                  }}
                >
                  重新加载图片
                </Button>
              </div>
            )}
          </div>
          <aside className="picture-practice-panel" aria-label="配对词池和反馈">
            <div>
              <h2>单词词池</h2>
              <p>
                已配对 {solved} / {ids.length} · 首次无提示匹配 {independent}
              </p>
              <p className="text-muted-foreground">
                {selectedWord
                  ? `已选 ${words.find((w) => String(w.id) === selectedWord)?.word}，请选择图中空位。`
                  : "拖入空位，或选词后点空位。"}
              </p>
            </div>
            <div className="picture-word-bank" aria-label="单词词池">
              {(session.poolOrder || []).map((id) => {
                const word = words.find((w) => String(w.id) === id)!;
                const used = session.entries[id]?.latest === "matched";
                return (
                  <Button
                    key={id}
                    variant="outline"
                    className="picture-word"
                    data-word-id={id}
                    disabled={blocked || used}
                    aria-pressed={selectedWord === id}
                    draggable={!blocked && !used}
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", id);
                      event.dataTransfer.effectAllowed = "move";
                      setSelectedWord(id);
                    }}
                    onClick={() => {
                      if (Date.now() > ignoreClick.current)
                        setSelectedWord(selectedWord === id ? null : id);
                    }}
                    onPointerDown={(event) => {
                      if (event.pointerType === "mouse" || blocked || used)
                        return;
                      touch.current = {
                        id,
                        x: event.clientX,
                        y: event.clientY,
                        moved: false,
                      };
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerMove={(event) => {
                      const drag = touch.current;
                      if (!drag || drag.id !== id) return;
                      if (
                        Math.hypot(
                          event.clientX - drag.x,
                          event.clientY - drag.y,
                        ) > 6
                      )
                        drag.moved = true;
                      if (drag.moved)
                        setGhost({
                          x: event.clientX,
                          y: event.clientY,
                          word: word.word,
                        });
                    }}
                    onPointerUp={(event) => {
                      const drag = touch.current;
                      if (drag?.moved) {
                        ignoreClick.current = Date.now() + 500;
                        const slot = document
                          .elementFromPoint(event.clientX, event.clientY)
                          ?.closest<HTMLElement>("[data-picture-slot]");
                        if (slot && root.current?.contains(slot))
                          place(Number(slot.dataset.pictureSlot), id);
                      }
                      touch.current = null;
                      setGhost(null);
                    }}
                    onPointerCancel={() => {
                      touch.current = null;
                      setGhost(null);
                    }}
                  >
                    <span lang="en">{word.word}</span>
                    {used && <span aria-hidden>✓</span>}
                  </Button>
                );
              })}
            </div>
            <Button
              variant="outline"
              disabled={
                blocked ||
                selectedSlot < 0 ||
                session.entries[ids[selectedSlot]]?.latest === "matched"
              }
              onClick={hint}
            >
              位置 {selectedSlot >= 0 ? selectedSlot + 1 : "…"} 的中文提示
            </Button>
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="picture-feedback"
              data-result={
                feedback?.correct === true
                  ? "correct"
                  : feedback?.correct === false
                    ? "wrong"
                    : "hint"
              }
            >
              {targetWord ? (
                <>
                  <h3>
                    {feedback?.correct === true
                      ? "✓ 配对正确"
                      : feedback?.correct === false
                        ? "× 再试一次"
                        : "位置提示"}{" "}
                    · 位置 {feedback!.target + 1}
                  </h3>
                  {sourceWord && (
                    <p>
                      <strong lang="en">{sourceWord.word}</strong>：
                      {sourceWord.definition_zh}
                    </p>
                  )}
                  {feedback?.correct ? (
                    <>
                      <p lang="en">{targetWord.example_en}</p>
                      <p>{targetWord.example_zh}</p>
                      <p>
                        {
                          lesson.diagram.teaching?.[
                            targetWord.word.toLowerCase()
                          ]?.caution
                        }
                      </p>
                    </>
                  ) : (
                    <p>
                      这个位置表示：{targetWord.definition_zh}
                      。请结合图中物体重新选择。
                    </p>
                  )}
                </>
              ) : (
                <p>
                  每个空位对应本图一个单词。放入后会显示词义；配对正确还可对照本课例句。
                </p>
              )}
            </div>
            {solved === ids.length && valid && (
              <Alert>
                <AlertTitle>本图已完成</AlertTitle>
                <AlertDescription>
                  配对 {solved} 个，首次无提示匹配 {independent}{" "}
                  个。可重新练习巩固；本次结果不代表长期掌握。
                </AlertDescription>
              </Alert>
            )}
            <p className="text-muted-foreground">
              进度仅保存在本浏览器。
              {lesson.diagram.image && "场景为 AI 生成插图，可能含示意细节。"}
            </p>
          </aside>
        </div>
        {ghost && (
          <div
            className="picture-drag-ghost"
            style={{ left: ghost.x, top: ghost.y }}
            lang="en"
          >
            {ghost.word}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

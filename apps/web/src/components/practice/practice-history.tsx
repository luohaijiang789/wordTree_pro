"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  PRACTICE_STORAGE_KEY,
  decodeSessions,
  type PracticeSession,
} from "@/lib/practice-session";
export function PracticeHistory() {
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    try {
      setSessions(
        Object.values(
          decodeSessions(localStorage.getItem(PRACTICE_STORAGE_KEY)),
        ),
      );
    } catch {
      setNotice("本机记录不可读取。可清除后重新开始；现有课程仍能学习。");
    }
  }, []);
  const entries = sessions.flatMap((s) => Object.values(s.entries));
  const first = entries.filter(
    (e) => e.first?.outcome === "matched" && !e.first.assisted,
  ).length;
  return (
    <section className="practice-local" aria-label="本机练习记录">
      <div>
        <strong>本机练习记录</strong>
        <p>
          {entries.filter((e) => e.first).length} 题已有记录 · 首次无提示匹配{" "}
          {first} 题
        </p>
        <p>只保存在当前浏览器，可清除；不表示长期掌握，不上传到账号。</p>
        {notice && <p role="status">{notice}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {!confirm ? (
          <Button variant="outline" onClick={() => setConfirm(true)}>
            清除本机记录
          </Button>
        ) : (
          <>
            <Button
              variant="destructive"
              onClick={() => {
                try {
                  localStorage.removeItem(PRACTICE_STORAGE_KEY);
                  setSessions([]);
                  setNotice("本机练习记录已清除。");
                  setConfirm(false);
                } catch {
                  setNotice("无法清除浏览器记录，请检查浏览器存储设置。");
                }
              }}
            >
              确认清除
            </Button>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              取消
            </Button>
          </>
        )}
      </div>
    </section>
  );
}

"use client";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Expand,
  Eye,
  EyeOff,
  GitBranch,
  PanelRight,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { Lesson } from "@/lib/api";
import { MermaidMap } from "./mermaid-map";
import { rulePath } from "./rule-path";

export function RootWorkspace({
  lesson,
  selected,
  onSelect,
  defaultOpen = false,
}: {
  lesson: Lesson;
  selected: number;
  onSelect: (index: number) => void;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [cluster, setCluster] = useState("");
  const [hideChinese, setHideChinese] = useState(false);
  const [details, setDetails] = useState(false);
  const scoped = useMemo(() => {
    const group = lesson.diagram.clusters?.find((item) => item.id === cluster);
    if (!group) return lesson;
    const included = new Set(group.words.map((word) => word.toLowerCase()));
    return {
      ...lesson,
      words: lesson.words.filter((word) =>
        included.has(word.word.toLowerCase()),
      ),
      diagram: {
        ...lesson.diagram,
        nodes: lesson.diagram.nodes.filter((node) =>
          included.has(node.word.toLowerCase()),
        ),
        edges: lesson.diagram.edges.filter(
          (edge) =>
            included.has(edge.source.toLowerCase()) &&
            included.has(edge.target.toLowerCase()),
        ),
        clusters: [group],
      },
    };
  }, [lesson, cluster]);
  const word = lesson.words[selected];
  const root = lesson.diagram.root_word;
  const path = rulePath(lesson, word.word);
  const note = lesson.diagram.teaching?.[word.word.toLowerCase()];
  function selectWord(index: number) {
    setDetails(true);
    onSelect(
      lesson.words.findIndex((word) => word.id === scoped.words[index].id),
    );
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Expand data-icon="inline-start" />
          全页导图学习
        </Button>
      </DialogTrigger>
      <DialogContent
        className="root-workspace"
        showCloseButton={false}
        fullPage
        data-rule-tree={Boolean(root)}
      >
        <header className="root-workspace-header">
          <div>
            {root && (
              <p className="root-workspace-eyebrow">
                <GitBranch aria-hidden="true" />
                词根图谱
              </p>
            )}
            <DialogTitle className={root ? "root-workspace-title" : undefined}>
              {root ? (
                <>
                  <span className="workspace-root-word">{root}</span>
                  <span>能力词族</span>
                </>
              ) : (
                lesson.title
              )}
            </DialogTitle>
            <DialogDescription>
              {root
                ? `从 ${root} 出发，沿箭头理解每一步变化 · Esc 返回`
                : "先看全局，再分组学习 · 图卡两行 · Esc 返回"}
            </DialogDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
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
              variant="outline"
              aria-pressed={details}
              onClick={() => setDetails(!details)}
            >
              <PanelRight data-icon="inline-start" />
              词条说明
            </Button>
            <DialogClose asChild>
              <Button variant="outline">
                <X data-icon="inline-start" />
                退出全页
              </Button>
            </DialogClose>
          </div>
        </header>
        {!root && (
          <nav className="root-workspace-groups" aria-label="按学习分区查看">
            {[
              { id: "", label: "全部", words: lesson.words },
              ...(lesson.diagram.clusters || []),
            ].map((group) => (
              <Button
                key={group.id}
                variant={cluster === group.id ? "secondary" : "ghost"}
                aria-pressed={cluster === group.id}
                onClick={() => {
                  setCluster(group.id);
                  if (group.id)
                    onSelect(
                      lesson.words.findIndex(
                        (word) =>
                          word.word.toLowerCase() ===
                          String(group.words[0]).toLowerCase(),
                      ),
                    );
                }}
              >
                {group.label} · {group.words.length}
              </Button>
            ))}
          </nav>
        )}
        {root && (
          <div className="rule-tree-guide">
            <p>从左向右读，沿箭头理解变化。点击词卡，展开这一步的构词规律。</p>
            <div className="flex gap-2">
              <Badge variant="secondary">{lesson.words.length} 个词</Badge>
              <Badge variant="outline">
                {lesson.diagram.edges.length} 条变化规则
              </Badge>
            </div>
          </div>
        )}
        <div className="root-workspace-body" data-details={details}>
          <MermaidMap
            key={cluster}
            overview
            lesson={scoped}
            selected={Math.max(
              0,
              scoped.words.findIndex((item) => item.id === word.id),
            )}
            hideChinese={hideChinese}
            onSelect={selectWord}
          />
          {details && (
            <aside
              className="root-workspace-detail"
              aria-label="全页词条说明"
              aria-live="polite"
            >
              {root && <p className="root-detail-kicker">当前词条</p>}
              <h2>{word.word}</h2>
              <p>
                {word.pos}
                {!hideChinese && ` · ${word.definition_zh}`}
              </p>
              {root && (
                <section className="word-rule-path" aria-label="构词规则路径">
                  <h3>{path.length ? "这一步怎样变化？" : "从这个词出发"}</h3>
                  {path.length ? (
                    <ol>
                      {path.map((edge, index) => (
                        <li key={edge.target}>
                          <div className="rule-word-pair">
                            <Button
                              variant="ghost"
                              onClick={() =>
                                onSelect(
                                  lesson.words.findIndex(
                                    (item) =>
                                      item.word.toLowerCase() ===
                                      edge.source.toLowerCase(),
                                  ),
                                )
                              }
                            >
                              {edge.source}
                            </Button>
                            <ArrowRight aria-hidden="true" />
                            <strong>{edge.target}</strong>
                          </div>
                          <p className="rule-step-label">
                            <span className="rule-step-number">
                              {index + 1}
                            </span>
                            {edge.label}
                          </p>
                          <p>{edge.explanation}</p>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p>
                      先读 able 的“能够”义，再顺着箭头比较词性或意义的变化。
                    </p>
                  )}
                </section>
              )}
              <section className={root ? "root-word-example" : undefined}>
                {root && <h3>放进句子</h3>}
                <p lang="en">{word.example_en}</p>
                {!hideChinese && <p>{word.example_zh}</p>}
              </section>
              <section className={root ? "root-word-memory" : undefined}>
                <h3>帮助记忆</h3>
                <p>{note?.memory}</p>
              </section>
              {note?.caution && (
                <p className={root ? "root-word-caution" : undefined}>
                  {note.caution}
                </p>
              )}
              {root ? (
                <details className="root-word-origin">
                  <summary>词源与边界说明</summary>
                  {note?.origin_note && <p>{note.origin_note}</p>}
                  <p>{lesson.diagram.note}</p>
                </details>
              ) : (
                <>
                  {note?.origin_note && (
                    <>
                      <h3>词源与形式边界</h3>
                      <p>{note.origin_note}</p>
                    </>
                  )}
                  <p className="text-muted-foreground">{lesson.diagram.note}</p>
                </>
              )}
            </aside>
          )}
        </div>
        <div className="root-workspace-words" aria-label="全页词条列表">
          {root && <span className="root-word-nav-label">词条导航</span>}
          {scoped.words.map((item, index) => (
            <Button
              key={item.id}
              variant={word.id === item.id ? "secondary" : "ghost"}
              aria-pressed={word.id === item.id}
              onClick={() => selectWord(index)}
            >
              {item.word}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

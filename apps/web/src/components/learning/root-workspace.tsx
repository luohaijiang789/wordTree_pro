"use client";
import { useMemo, useState } from "react";
import { Expand, Eye, EyeOff, PanelRight, X } from "lucide-react";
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
      >
        <header className="root-workspace-header">
          <div>
            <DialogTitle>{lesson.title}</DialogTitle>
            <DialogDescription>
              先看全局，再分组学习 · 图卡两行 · Esc 返回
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
              <h2>{word.word}</h2>
              <p>
                {word.pos}
                {!hideChinese && ` · ${word.definition_zh}`}
              </p>
              <p lang="en">{word.example_en}</p>
              {!hideChinese && <p>{word.example_zh}</p>}
              <h3>帮助记忆</h3>
              <p>{note?.memory}</p>
              {note?.caution && <p>{note.caution}</p>}
              {note?.origin_note && (
                <>
                  <h3>词源与形式边界</h3>
                  <p>{note.origin_note}</p>
                </>
              )}
              <p className="text-muted-foreground">{lesson.diagram.note}</p>
            </aside>
          )}
        </div>
        <div className="root-workspace-words" aria-label="全页词条列表">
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

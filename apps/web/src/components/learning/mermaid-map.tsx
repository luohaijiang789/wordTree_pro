"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Lesson } from "@/lib/api";

const escape = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
let engine: Promise<typeof import("mermaid")> | undefined;
function getMermaid() {
  engine ||= import("mermaid").then((module) => {
    module.default.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: "base",
      maxEdges: 100,
      maxTextSize: 30000,
      themeVariables: {
        primaryColor: "#eaf2ed",
        primaryTextColor: "#203c32",
        primaryBorderColor: "#93b6a2",
        lineColor: "#7b9387",
        fontSize: "17px",
        fontFamily: "system-ui, sans-serif",
      },
      flowchart: {
        htmlLabels: true,
        useMaxWidth: false,
        curve: "basis",
        nodeSpacing: 22,
        rankSpacing: 45,
        padding: 16,
      },
    });
    return module;
  });
  return engine;
}

function graphSource(lesson: Lesson, hideChinese: boolean) {
  const branch = lesson.diagram.kind === "branches";
  const lines = ["flowchart LR"];
  if (branch)
    lines.push(`hub(("${escape(lesson.diagram.focus || lesson.title)}"))`);
  lesson.words.forEach((word, index) => {
    const note = lesson.diagram.teaching?.[word.word.toLowerCase()];
    const label = [
      word.word,
      note?.phonetic ? `/${note.phonetic}/` : "",
      note?.syllables?.join(" · ") || "",
      hideChinese ? "" : word.definition_zh,
    ]
      .filter(Boolean)
      .map(escape)
      .join("<br/>");
    lines.push(`w${index}["${label}"]`);
    if (branch)
      lines.push(
        index < Math.ceil(lesson.words.length / 2)
          ? `w${index} --- hub`
          : `hub --- w${index}`,
      );
  });
  if (!branch)
    lesson.diagram.edges.forEach((edge) => {
      const source = lesson.words.findIndex(
        (w) => w.word.toLowerCase() === edge.source.toLowerCase(),
      );
      const target = lesson.words.findIndex(
        (w) => w.word.toLowerCase() === edge.target.toLowerCase(),
      );
      if (source >= 0 && target >= 0)
        lines.push(`w${source} -->|"${escape(edge.label)}"| w${target}`);
    });
  lines.push(
    "classDef word fill:#ffffff,stroke:#a9beb1,color:#203c32,rx:12,ry:12;",
  );
  lesson.words.forEach((_, index) => lines.push(`class w${index} word;`));
  return lines.join("\n");
}

export function MermaidMap({
  lesson,
  selected,
  hideChinese,
  onSelect,
}: {
  lesson: Lesson;
  selected: number;
  hideChinese: boolean;
  onSelect: (index: number) => void;
}) {
  const id = "vocab" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const viewport = useRef<HTMLDivElement>(null);
  const drawing = useRef<HTMLDivElement>(null);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const [size, setSize] = useState({ width: 900, height: 600 });
  const [zoom, setZoom] = useState(1);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    let cancelled = false;
    async function render() {
      try {
        const mermaid = (await getMermaid()).default;
        const result = await mermaid.render(
          id,
          graphSource(lesson, hideChinese),
        );
        if (cancelled || !drawing.current) return;
        drawing.current.innerHTML = result.svg; // Mermaid strict mode sanitizes labels; no user-entered diagram source.
        const svg = drawing.current.querySelector("svg");
        if (!svg) throw new Error("Missing diagram");
        const box = svg.viewBox.baseVal;
        setSize({ width: Math.ceil(box.width), height: Math.ceil(box.height) });
        svg.style.maxWidth = "none";
        svg.style.width = "100%";
        svg.style.height = "100%";
        svg.setAttribute("aria-label", `${lesson.title}：关系导图`);
        drawing.current
          .querySelectorAll<SVGGElement>("g.node")
          .forEach((node) => {
            const match = node.id.match(/flowchart-w(\d+)-/);
            if (!match) return;
            const index = Number(match[1]);
            node.setAttribute("role", "button");
            node.setAttribute("tabindex", "0");
            node.setAttribute("aria-label", `选择 ${lesson.words[index].word}`);
            node.dataset.wordIndex = String(index);
            node.setAttribute("aria-pressed", String(index === selectedRef.current));
            node.addEventListener("click", () => onSelectRef.current(index));
            node.addEventListener("keydown", (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectRef.current(index);
              }
            });
          });
        setState("ready");
        requestAnimationFrame(() => {
          if (viewport.current) {
            viewport.current.scrollLeft = Math.max(
              0,
              (box.width - viewport.current.clientWidth) / 2,
            );
            viewport.current.scrollTop = Math.max(
              0,
              (box.height - viewport.current.clientHeight) / 2,
            );
          }
        });
      } catch {
        if (!cancelled) setState("error");
      }
    }
    render();
    return () => {
      cancelled = true;
    };
  }, [id, lesson, hideChinese]);
  useEffect(() => {
    drawing.current
      ?.querySelectorAll<SVGGElement>("[data-word-index]")
      .forEach((node) =>
        node.setAttribute(
          "aria-pressed",
          String(Number(node.dataset.wordIndex) === selected),
        ),
      );
  }, [selected, state]);
  return (
    <div className="mermaid-map">
      <div className="map-tools">
        <span>点击词条展开解释 · 可滚动查看全图</span>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="缩小导图"
            onClick={() => setZoom((v) => Math.max(0.65, v - 0.15))}
          >
            <Minus />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="恢复导图大小"
            onClick={() => setZoom(1)}
          >
            <RotateCcw />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="放大导图"
            onClick={() => setZoom((v) => Math.min(1.6, v + 0.15))}
          >
            <Plus />
          </Button>
        </div>
      </div>
      {state === "loading" && <Skeleton className="m-6 h-80" />}
      {state === "error" && (
        <p role="status" className="p-6">
          导图暂时无法加载，仍可使用下方完整词条列表学习。
        </p>
      )}
      <div
        className="map-viewport"
        ref={viewport}
        tabIndex={0}
        aria-label="可滚动的词汇关系图"
        hidden={state !== "ready"}
      >
        <div style={{ width: size.width * zoom, height: size.height * zoom }}>
          <div
            ref={drawing}
            style={{
              width: size.width,
              height: size.height,
              transform: `scale(${zoom})`,
              transformOrigin: "top left",
            }}
          />
        </div>
      </div>
    </div>
  );
}

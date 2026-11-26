"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Minus, Plus, RotateCcw, Scan } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Lesson } from "@/lib/api";
import { rulePath } from "./rule-path";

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
        wrappingWidth: 320,
      },
    });
    return module;
  });
  return engine;
}

const partOfSpeech: Record<string, string> = {
  noun: "n.",
  verb: "v.",
  adjective: "adj.",
  adverb: "adv.",
  preposition: "prep.",
  conjunction: "conj.",
  pronoun: "pron.",
  determiner: "det.",
  interjection: "interj.",
};

function graphSource(lesson: Lesson, hideChinese: boolean, overview = false) {
  const branch = lesson.diagram.kind === "branches";
  const lines = ["flowchart LR"];
  const clustered = Boolean(lesson.diagram.clusters?.length);
  const layered = branch && lesson.diagram.edges.length > 0;
  const focus = lesson.diagram.focus || lesson.title;
  if (branch && !layered)
    lines.push(
      `hub(("${escape(hideChinese ? focus.split(" · ")[0] : focus)}"))`,
    );
  lesson.words.forEach((word, index) => {
    const note = lesson.diagram.teaching?.[word.word.toLowerCase()];
    const label = branch
      ? `<strong>${escape(word.word)}</strong><br/><span>${escape(
          [
            partOfSpeech[word.pos] || word.pos,
            hideChinese ? "" : word.definition_zh.split(/[，。]/)[0],
          ]
            .filter(Boolean)
            .join(" "),
        )}</span>`
      : [
          word.word,
          note?.phonetic ? `/${note.phonetic}/` : "",
          note?.syllables?.join(" · ") || "",
          hideChinese ? "" : word.definition_zh,
        ]
          .filter(Boolean)
          .map(escape)
          .join("<br/>");
    lines.push(`w${index}["${label}"]`);
    if (branch && !layered && !clustered)
      lines.push(
        index < Math.ceil(lesson.words.length / 2)
          ? `w${index} --- hub`
          : `hub --- w${index}`,
      );
  });
  lesson.diagram.clusters?.forEach((cluster) => {
    const clusterId = `cluster_${cluster.id.replaceAll("-", "_")}`;
    const title = hideChinese ? cluster.label.split(" · ")[0] : cluster.label;
    lines.push(`subgraph ${clusterId}["${escape(title)}"]`, "direction TB");
    cluster.words.forEach((word) => {
      const index = lesson.words.findIndex(
        (w) => w.word.toLowerCase() === word.toLowerCase(),
      );
      if (index >= 0) lines.push(`w${index}`);
    });
    lines.push("end");
    if (branch && !layered) lines.push(`hub --- ${clusterId}`);
  });
  // Invisible links pack independent teaching sections into pairs in the full-page
  // overview. They are layout constraints, never stored as vocabulary relations.
  if (overview && layered && (lesson.diagram.clusters?.length || 0) > 1) {
    const clusters = lesson.diagram.clusters!;
    for (let i = 0; i + 1 < clusters.length; i += 2) {
      const a = clusters[i].id.replaceAll("-", "_");
      const b = clusters[i + 1].id.replaceAll("-", "_");
      lines.push(`cluster_${a} ~~~ cluster_${b}`);
    }
  }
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
  overview = false,
}: {
  lesson: Lesson;
  selected: number;
  hideChinese: boolean;
  onSelect: (index: number) => void;
  overview?: boolean;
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
  const [drawVersion, setDrawVersion] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const fitted = useRef(false);
  useEffect(() => {
    if (!overview || state !== "ready" || fitted.current || !viewport.current)
      return;
    fitted.current = true;
    setZoom(
      Math.max(
        0.01,
        Math.min(
          1,
          (viewport.current.clientWidth - 24) / size.width,
          (viewport.current.clientHeight - 24) / size.height,
        ),
      ),
    );
  }, [overview, size, drawVersion, state]);

  useEffect(() => {
    let cancelled = false;
    async function render() {
      try {
        const mermaid = (await getMermaid()).default;
        const result = await mermaid.render(
          id,
          graphSource(lesson, hideChinese, overview),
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
            if (
              lesson.diagram.root_word?.toLowerCase() ===
              lesson.words[index].word.toLowerCase()
            ) {
              node.dataset.root = "true";
              node
                .querySelector("rect")
                ?.style.setProperty("fill", "var(--primary)", "important");
              node
                .querySelectorAll<HTMLElement>(".nodeLabel, .nodeLabel *")
                .forEach((label) => {
                  label.style.setProperty(
                    "color",
                    "var(--primary-foreground)",
                    "important",
                  );
                });
            }
            const parts =
              lesson.diagram.teaching?.[lesson.words[index].word.toLowerCase()]
                ?.parts;
            const modifier =
              parts?.[0]?.kind === "prefix"
                ? "prefix"
                : parts?.at(-1)?.kind === "suffix"
                  ? "suffix"
                  : null;
            if (modifier) {
              node.classList.add(modifier);
              node
                .querySelector("rect")
                ?.style.setProperty(
                  "fill",
                  `var(--part-${modifier}-bg)`,
                  "important",
                );
            }
            node.setAttribute(
              "aria-pressed",
              String(index === selectedRef.current),
            );
            node.addEventListener("click", () => onSelectRef.current(index));
            node.addEventListener("keydown", (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectRef.current(index);
              }
            });
          });
        setState("ready");
        setDrawVersion((version) => version + 1);
      } catch {
        if (!cancelled) setState("error");
      }
    }
    render();
    return () => {
      cancelled = true;
    };
  }, [id, lesson, hideChinese, overview]);
  useEffect(() => {
    const path = rulePath(lesson, lesson.words[selected].word);
    const ancestors = new Set(
      path.flatMap((edge) => [
        edge.source.toLowerCase(),
        edge.target.toLowerCase(),
      ]),
    );
    drawing.current
      ?.querySelectorAll<SVGGElement>("[data-word-index]")
      .forEach((node) => {
        node.setAttribute(
          "aria-pressed",
          String(Number(node.dataset.wordIndex) === selected),
        );
        node.dataset.onPath = String(
          ancestors.has(
            lesson.words[Number(node.dataset.wordIndex)].word.toLowerCase(),
          ),
        );
        if (lesson.diagram.root_word) {
          const active =
            Number(node.dataset.wordIndex) === selected ||
            node.dataset.onPath === "true" ||
            node.dataset.root === "true";
          node
            .querySelector("rect")
            ?.style.setProperty(
              "stroke",
              active ? "var(--primary)" : "#a9beb1",
              "important",
            );
        }
      });
    if (lesson.diagram.root_word) {
      const links = new Set(
        path.map(
          (edge) => `${edge.source.toLowerCase()}:${edge.target.toLowerCase()}`,
        ),
      );
      drawing.current
        ?.querySelectorAll<SVGPathElement>("path[data-edge='true']")
        .forEach((edge) => {
          const match = edge.dataset.id?.match(/^L_w(\d+)_w(\d+)_/);
          if (!match) return;
          const a = lesson.words[Number(match[1])]?.word.toLowerCase();
          const b = lesson.words[Number(match[2])]?.word.toLowerCase();
          edge.dataset.onPath = String(links.has(`${a}:${b}`));
        });
    }
    let frame = 0;
    const panel = viewport.current;
    const revealSelected = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const node = drawing.current?.querySelector<SVGGElement>(
          `[data-word-index="${selected}"]`,
        );
        if (!panel || !node || state !== "ready") return;
        const area = panel.getBoundingClientRect();
        const box = node.getBoundingClientRect();
        if (
          box.left < area.left + 8 ||
          box.right > area.right - 8 ||
          box.top < area.top + 8 ||
          box.bottom > area.bottom - 8
        ) {
          panel.scrollTo({
            left: Math.max(
              0,
              panel.scrollLeft +
                box.left -
                area.left +
                (box.width - panel.clientWidth) / 2,
            ),
            top: Math.max(
              0,
              panel.scrollTop +
                box.top -
                area.top +
                (box.height - panel.clientHeight) / 2,
            ),
          });
        }
      });
    };
    const observer = new ResizeObserver(revealSelected);
    if (panel) observer.observe(panel);
    revealSelected();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [selected, state, drawVersion, zoom, lesson]);
  return (
    <div className="mermaid-map">
      <div className="map-tools">
        <span>
          {lesson.diagram.kind === "branches" && lesson.diagram.edges.length
            ? "沿箭头理解构词变化 · 可滚动查看"
            : "点击词条展开解释 · 可滚动查看全图"}
        </span>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="缩小导图"
            onClick={() => setZoom((v) => Math.max(0.03, v / 1.2))}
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
            aria-label="适应全图"
            onClick={() => {
              if (!viewport.current) return;
              const next = Math.max(
                0.01,
                Math.min(
                  1,
                  (viewport.current.clientWidth - 24) / size.width,
                  (viewport.current.clientHeight - 24) / size.height,
                ),
              );
              setZoom(next);
              viewport.current.scrollTo({ left: 0, top: 0 });
            }}
          >
            <Scan />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="放大导图"
            onClick={() => setZoom((v) => Math.min(1.6, v * 1.2))}
          >
            <Plus />
          </Button>
        </div>
      </div>
      {state === "ready" && (
        <p className="map-legend">
          <span>{Math.round(zoom * 100)}%</span>
          {lesson.diagram.root_word ? (
            <>
              <span className="rule-color-key" data-part="root">
                起点
              </span>
              <span className="rule-color-key" data-part="prefix">
                前缀变化
              </span>
              <span className="rule-color-key" data-part="suffix">
                词尾变化
              </span>
              <small>沿箭头读规则</small>
            </>
          ) : (
            <> 蓝色：前缀变化 · 紫色：后缀形式 · 连线表示图中注明的关系</>
          )}
        </p>
      )}
      {state === "loading" && <Skeleton className="m-6 h-80" />}
      {state === "error" && (
        <p role="status" className="p-6">
          导图暂时无法加载，仍可使用下方完整词条列表学习。
        </p>
      )}
      <div
        className="map-viewport"
        data-rule-tree={Boolean(lesson.diagram.root_word)}
        ref={viewport}
        tabIndex={0}
        aria-label="可滚动的词汇关系图"
        hidden={state !== "ready"}
      >
        <div
          style={{
            width: size.width * zoom,
            height: size.height * zoom,
            marginInline: overview ? "auto" : undefined,
          }}
        >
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

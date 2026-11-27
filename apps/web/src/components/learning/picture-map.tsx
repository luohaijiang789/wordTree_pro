"use client";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { Lesson } from "@/lib/api";
import { SceneArt } from "./artwork";
import { SceneIllustration } from "./scene-illustration";

export function PictureMap({
  lesson,
  selected,
  onSelect,
  hideChinese,
  renderNode,
  onImageFailure,
}: {
  lesson: Lesson;
  selected: number;
  onSelect: (index: number) => void;
  hideChinese: boolean;
  renderNode?: (
    index: number,
    style: CSSProperties,
    className: string,
  ) => ReactNode;
  onImageFailure?: () => void;
}) {
  const anatomy = lesson.diagram.kind === "anatomy";
  const [imageFailed, setImageFailed] = useState(false);
  const nodes = lesson.diagram.nodes;
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const panel = viewport.current;
    if (!panel || anatomy) return;
    let frame = 0;
    const reveal = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const button = panel.querySelector<HTMLButtonElement>(
          'button[aria-pressed="true"]',
        );
        if (!button) return;
        const box = button.getBoundingClientRect();
        const area = panel.getBoundingClientRect();
        if (box.left < area.left + 8 || box.right > area.right - 8) {
          panel.scrollTo({
            left: Math.max(
              0,
              panel.scrollLeft +
                box.left -
                area.left +
                (box.width - panel.clientWidth) / 2,
            ),
          });
        }
      });
    };
    const observer = new ResizeObserver(reveal);
    observer.observe(panel);
    reveal();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [selected, anatomy, hideChinese, lesson.id]);
  return (
    <div
      className="picture-scroll"
      ref={viewport}
      tabIndex={0}
      aria-label={anatomy ? "人体部位标注图" : "可横向滚动的场景图"}
    >
      <div
        className={anatomy ? "anatomy-canvas" : "scene-canvas"}
        data-layout={lesson.diagram.layout}
      >
        {lesson.diagram.image ? (
          <SceneIllustration
            image={
              renderNode
                ? {
                    ...lesson.diagram.image,
                    alt: "配对练习场景，请将词池单词放入对应空位",
                  }
                : lesson.diagram.image
            }
            eager
            onFailure={() => {
              setImageFailed(true);
              onImageFailure?.();
            }}
          />
        ) : (
          <SceneArt kind={anatomy ? "body" : lesson.diagram.layout || "room"} />
        )}
        {anatomy && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="label-connectors"
          >
            {nodes.map((node, index) => (
              <g key={node.word} data-selected={selected === index}>
                <path
                  d={`M${node.side === "left" ? 22 : 78} ${node.label_y} L${node.side === "left" ? 28 : 72} ${node.label_y} L${node.x} ${node.y}`}
                />
                <circle cx={node.x || 0} cy={node.y || 0} r=".7" />
              </g>
            ))}
          </svg>
        )}
        {!imageFailed &&
          nodes.map((node, index) =>
            renderNode ? (
              renderNode(
                index,
                anatomy
                  ? {
                      top: `${node.label_y}%`,
                      [node.side === "left" ? "left" : "right"]: "1%",
                    }
                  : { left: `${node.x}%`, top: `${node.y}%` },
                anatomy ? "body-label" : "scene-label",
              )
            ) : (
              <button
                key={node.word}
                type="button"
                className={anatomy ? "body-label" : "scene-label"}
                data-selected={selected === index}
                aria-pressed={selected === index}
                aria-label={`选择 ${node.word}`}
                onClick={() => onSelect(index)}
                style={
                  anatomy
                    ? {
                        top: `${node.label_y}%`,
                        [node.side === "left" ? "left" : "right"]: "1%",
                      }
                    : { left: `${node.x}%`, top: `${node.y}%` }
                }
              >
                <strong lang="en">{node.word}</strong>
                {!hideChinese && (
                  <span>
                    {lesson.words[index].definition_zh.split(/[，；（]/)[0]}
                  </span>
                )}
              </button>
            ),
          )}
      </div>
    </div>
  );
}

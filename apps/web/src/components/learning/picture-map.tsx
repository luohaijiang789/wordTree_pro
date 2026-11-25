"use client";
import type { Lesson } from "@/lib/api";
import { SceneArt } from "./artwork";

export function PictureMap({
  lesson,
  selected,
  onSelect,
  hideChinese,
}: {
  lesson: Lesson;
  selected: number;
  onSelect: (index: number) => void;
  hideChinese: boolean;
}) {
  const anatomy = lesson.diagram.kind === "anatomy";
  const nodes = lesson.diagram.nodes;
  return (
    <div
      className="picture-scroll"
      tabIndex={0}
      aria-label={anatomy ? "人体部位标注图" : "可横向滚动的场景图"}
    >
      <div className={anatomy ? "anatomy-canvas" : "scene-canvas"}>
        <SceneArt kind={anatomy ? "body" : lesson.diagram.layout || "room"} />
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
        {nodes.map((node, index) => (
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
              <span>{lesson.words[index].definition_zh.split("，")[0]}</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

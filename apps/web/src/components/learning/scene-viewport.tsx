"use client";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Minus, Plus, RotateCcw, Scan } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/api";
import { PictureMap } from "./picture-map";

export function SceneViewport({
  lesson,
  selected,
  onSelect,
  hideChinese,
  renderNode,
  onImageFailure,
  minimumZoom = 0.65,
}: {
  lesson: Lesson;
  selected: number;
  onSelect: (index: number) => void;
  hideChinese: boolean;
  renderNode?: ComponentProps<typeof PictureMap>["renderNode"];
  onImageFailure?: () => void;
  minimumZoom?: number;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ width: 1000, height: 700 });
  const [manualZoom, setManualZoom] = useState<number | null>(null);
  const anatomy = lesson.diagram.kind === "anatomy";
  const width = anatomy ? 700 : 900;
  const height = anatomy
    ? 800
    : lesson.diagram.image
      ? Math.round(
          (900 * lesson.diagram.image.height) / lesson.diagram.image.width,
        )
      : 520;
  const fit = Math.min(
    1.5,
    Math.max(0.01, (area.width - 32) / width),
    Math.max(0.01, (area.height - 32) / height),
  );
  // Keep labels readable on narrow screens; the explicit fit action can show the entire scene.
  const zoom = manualZoom ?? Math.max(minimumZoom, fit);
  useEffect(() => {
    const panel = viewport.current;
    if (!panel) return;
    const observer = new ResizeObserver(() =>
      setArea({ width: panel.clientWidth, height: panel.clientHeight }),
    );
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const panel = viewport.current;
      const label = panel?.querySelector('button[aria-pressed="true"]');
      if (!panel || !label) return;
      const a = label.getBoundingClientRect(),
        b = panel.getBoundingClientRect();
      if (
        a.left < b.left ||
        a.right > b.right ||
        a.top < b.top ||
        a.bottom > b.bottom
      ) {
        panel.scrollBy({
          left: a.left - b.left + (a.width - b.width) / 2,
          top: a.top - b.top + (a.height - b.height) / 2,
        });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [selected, area, zoom]);
  return (
    <section className="visual-scene" aria-label="场景画布">
      <div className="map-tools">
        <span>
          {Math.round(zoom * 100)}%{lesson.diagram.image && " · AI 插图"}
        </span>
        <div className="flex gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="缩小场景"
            onClick={() => setManualZoom(Math.max(0.1, zoom / 1.2))}
          >
            <Minus />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="恢复场景大小"
            onClick={() => setManualZoom(1)}
          >
            <RotateCcw />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="适应全图"
            onClick={() => {
              setManualZoom(fit);
              viewport.current?.scrollTo({ left: 0, top: 0 });
            }}
          >
            <Scan />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="放大场景"
            onClick={() => setManualZoom(Math.min(2.5, zoom * 1.2))}
          >
            <Plus />
          </Button>
        </div>
      </div>
      <div
        className="visual-scene-viewport"
        ref={viewport}
        tabIndex={0}
        aria-label="可滚动缩放的场景图"
      >
        <div
          className="visual-scene-frame"
          style={{ width: width * zoom, height: height * zoom }}
        >
          <div
            className="visual-picture-stage"
            style={{ width, height, transform: `scale(${zoom})` }}
          >
            <PictureMap
              lesson={lesson}
              selected={selected}
              onSelect={onSelect}
              hideChinese={hideChinese}
              renderNode={renderNode}
              onImageFailure={onImageFailure}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

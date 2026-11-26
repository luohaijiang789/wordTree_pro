"use client";
import { useState } from "react";
import type { components } from "@/lib/generated/api";
export type SceneAsset = components["schemas"]["SceneImage"];
export function SceneIllustration({
  image,
  onFailure,
  eager = false,
}: {
  image: SceneAsset;
  onFailure?: () => void;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <div className="scene-image-fallback" role="status">
      插图暂时无法加载，可继续从词条导航学习。
    </div>
  ) : (
    <img
      className="raster-scene"
      src={image.path}
      alt={image.alt}
      width={image.width}
      height={image.height}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      onError={() => {
        setFailed(true);
        onFailure?.();
      }}
    />
  );
}

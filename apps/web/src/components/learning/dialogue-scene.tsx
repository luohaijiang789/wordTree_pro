"use client";
import { useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageHeader,
} from "@/components/ui/message";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SceneArt } from "./artwork";
import type { DailyCourse } from "@/lib/dialogues";
import { sceneFor, type DialogueScene } from "@/lib/dialogue-scenes";
export function SceneBackdrop({
  scene,
  className,
}: {
  scene: DialogueScene;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth === 0)
      setFailed(true);
  }, []);
  return (
    <div
      className={cn("conversation-backdrop", className)}
      aria-hidden="true"
      data-failed={failed}
    >
      {scene.image && !failed ? (
        <img
          ref={imgRef}
          src={scene.image}
          loading={className ? "lazy" : "eager"}
          alt=""
          onError={() => setFailed(true)}
        />
      ) : scene.art ? (
        <SceneArt kind={scene.art} />
      ) : null}
      <div className="conversation-backdrop-shade" />
    </div>
  );
}
export function Character({ src, label }: { src: string; label: string }) {
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth === 0)
      setFailed(true);
  }, [src]);
  return failed ? (
    <span
      className="scene-character-fallback"
      aria-label={`${label}插画不可用`}
    >
      {label.slice(0, 1)}
    </span>
  ) : (
    <img
      ref={imgRef}
      className="scene-character"
      src={src}
      alt=""
      onError={() => setFailed(true)}
    />
  );
}
export function DialogueMessage({
  course,
  roleId,
  learnerRole,
  children,
  onSpeak,
  speaking = false,
  className,
}: {
  course: DailyCourse;
  roleId: string;
  learnerRole: string;
  children: React.ReactNode;
  onSpeak?: () => void;
  speaking?: boolean;
  className?: string;
}) {
  const index = Math.max(
    0,
    course.roles.findIndex((r) => r.id === roleId),
  );
  const role = course.roles[index];
  const align = index === 0 ? "start" : "end";
  return (
    <Message
      align={align}
      className={cn("scene-message", className)}
      data-role={roleId}
      data-speaking={speaking}
    >
      <MessageAvatar variant="character" className="scene-person">
        <Character
          src={sceneFor(course.id).actors[index]}
          label={role.label.zh}
        />
      </MessageAvatar>
      <MessageContent>
        <MessageHeader className="scene-speaker">
          <span>
            {role.label.zh}
            {roleId === learnerRole ? " · 你" : ""}
          </span>
          {onSpeak && (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`朗读 ${role.label.zh}`}
              onClick={onSpeak}
            >
              <Volume2 data-icon="inline-start" />
            </Button>
          )}
        </MessageHeader>
        <Bubble
          variant={roleId === learnerRole ? "tinted" : "outline"}
          align={align}
          className="scene-bubble"
        >
          <BubbleContent>{children}</BubbleContent>
        </Bubble>
      </MessageContent>
    </Message>
  );
}

import type { Lesson } from "@/lib/api";

/** Ordered, typed rules from the declared root to a selected word. */
export function rulePath(lesson: Lesson, word: string) {
  const path: Lesson["diagram"]["edges"] = [];
  if (!lesson.diagram.root_word) return path;
  const seen = new Set<string>();
  let current = word.toLowerCase();
  while (
    current !== lesson.diagram.root_word.toLowerCase() &&
    !seen.has(current)
  ) {
    seen.add(current);
    const edge = lesson.diagram.edges.find(
      (e) => e.target.toLowerCase() === current,
    );
    if (!edge) return [];
    path.unshift(edge);
    current = edge.source.toLowerCase();
  }
  return path;
}

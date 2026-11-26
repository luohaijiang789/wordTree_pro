import type { Lesson } from "@/lib/api";
export type LearningTree = NonNullable<Lesson["diagram"]["tree"]>;

/** Read old immutable publications at one boundary. New lessons provide tree JSON. */
export function lessonTree(lesson: Lesson): LearningTree | null {
  if (lesson.diagram.tree) return lesson.diagram.tree;
  if (!lesson.diagram.root_word) return null;
  return {
    root_id: lesson.diagram.root_word.toLowerCase(),
    nodes: lesson.words.map((word) => ({
      id: word.word.toLowerCase(),
      kind: "word",
      word: word.word,
    })),
    edges: lesson.diagram.edges.map((edge) => ({
      ...edge,
      source: edge.source.toLowerCase(),
      target: edge.target.toLowerCase(),
      explanation: edge.explanation || edge.label,
      basis: "modern_form",
    })),
  };
}

export function treeWord(lesson: Lesson, id: string) {
  const node = lessonTree(lesson)?.nodes.find((node) => node.id === id);
  return node?.word
    ? lesson.words.find(
        (word) => word.word.toLowerCase() === node.word!.toLowerCase(),
      )
    : undefined;
}
export function treeLabel(lesson: Lesson, id: string) {
  return (
    treeWord(lesson, id)?.word ||
    lessonTree(lesson)?.nodes.find((node) => node.id === id)?.title ||
    id
  );
}

/** Ordered node/edge path, independent of the root's spelling or topic. */
export function rulePath(lesson: Lesson, word: string) {
  const tree = lessonTree(lesson);
  const path: LearningTree["edges"] = [];
  let current = tree?.nodes.find(
    (node) => node.word?.toLowerCase() === word.toLowerCase(),
  )?.id;
  if (!tree || !current) return path;
  const seen = new Set<string>();
  while (current !== tree.root_id && !seen.has(current)) {
    seen.add(current);
    const edge = tree.edges.find((edge) => edge.target === current);
    if (!edge) return [];
    path.unshift(edge);
    current = edge.source;
  }
  return path;
}

/** An actual subtree plus its ancestors; no manually invented memory clusters. */
export function treeScope(lesson: Lesson, branch: string): Lesson {
  const tree = lessonTree(lesson);
  if (!tree || !branch || branch === tree.root_id) return lesson;
  const included = new Set([branch]);
  for (let i = 0; i < tree.nodes.length; i++)
    tree.edges.forEach((edge) => {
      if (included.has(edge.source)) included.add(edge.target);
    });
  let current = branch;
  for (let i = 0; i < tree.nodes.length; i++) {
    const parent = tree.edges.find((edge) => edge.target === current);
    if (!parent) break;
    included.add(parent.source);
    current = parent.source;
  }
  const nodes = tree.nodes.filter((node) => included.has(node.id));
  const words = new Set(
    nodes.flatMap((node) => (node.word ? [node.word.toLowerCase()] : [])),
  );
  return {
    ...lesson,
    words: lesson.words.filter((word) => words.has(word.word.toLowerCase())),
    diagram: {
      ...lesson.diagram,
      root_word: null,
      nodes: lesson.diagram.nodes.filter((node) =>
        words.has(node.word.toLowerCase()),
      ),
      tree: {
        ...tree,
        nodes,
        edges: tree.edges.filter(
          (edge) => included.has(edge.source) && included.has(edge.target),
        ),
      },
    },
  };
}

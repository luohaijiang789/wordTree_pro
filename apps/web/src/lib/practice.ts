import type { Lesson } from "./api";
import pack from "../../../../data/editorial/practice/contrast-v2.json";

export type PracticeMode = "cloze" | "contrast" | "expression";
export const practiceModes = {
  cloze: { title: "语境填空", description: "读懂句子，用本课词完成表达。" },
  contrast: {
    title: "易混词辨析",
    description: "换一个情境，比较词义与用法。",
  },
  expression: {
    title: "短句表达",
    description: "用目标词写一句话，再对照参考表达。",
  },
};
export type Question = {
  id: string;
  type: PracticeMode;
  word: string;
  prompt: string;
  hint: string;
  answers: string[];
  options?: string[];
  explanation: string;
  example: string;
  exampleZh: string;
  evidence: string[];
};
export function hasContrast(lesson: {
  collection_id: string;
  slug: string;
  version: number;
}) {
  return pack.items.some(
    (item) =>
      item.collection_id === lesson.collection_id &&
      item.lesson_slug === lesson.slug &&
      item.lesson_version === lesson.version,
  );
}
export function questionsFor(lesson: Lesson, mode: PracticeMode): Question[] {
  if (mode === "contrast")
    return pack.items
      .filter(
        (item) =>
          item.collection_id === lesson.collection_id &&
          item.lesson_version === lesson.version &&
          item.lesson_slug === lesson.slug &&
          lesson.words.some((word) => word.word === item.target),
      )
      .map((item) => {
        const word = lesson.words.find((word) => word.word === item.target)!;
        return {
          id: `${lesson.id}:contrast-v2:${item.id}`,
          type: mode,
          word: word.word,
          prompt: item.prompt,
          hint: "比较选项的词性、所指对象或动作方向。",
          answers: [item.answer],
          options: item.options,
          explanation: item.explanation,
          example: word.example_en,
          exampleZh: word.example_zh,
          evidence: item.evidence,
        };
      });
  return lesson.words.map((word) => ({
    id: `${lesson.id}:${mode}:${word.id}`,
    type: mode,
    word: word.word,
    prompt:
      mode === "cloze"
        ? word.prompt
        : `用 ${word.word} 写一个完整英语句子，表达“${word.definition_zh}”这一义项。`,
    hint: word.definition_zh,
    answers: word.answer,
    explanation:
      mode === "cloze"
        ? "本题按指定课程词核对，其他英语表达也可能合理。先看语义和词形，再对照例句。"
        : "自主对照：目标词是否用了本课义项？主谓和词形是否合适？句子是否表达了完整意思？本工具不自动判断开放表达对错。",
    example: word.example_en,
    exampleZh: word.example_zh,
    evidence: word.evidence,
  }));
}

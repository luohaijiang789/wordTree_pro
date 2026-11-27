export type Bi = { en: string; zh: string };
export type DailyTurn = {
  id: string;
  role: string;
  line: Bi;
  stage?: Bi | null;
  intent: string;
  hint: string;
  checks: string[];
  alternatives: Bi[];
};
export type DailyRole = {
  id: string;
  label: Bi;
  goal: string;
  transfer: Bi;
  model: Bi;
  checks: string[];
};
export type DailyPath = {
  id: string;
  title: string;
  situation: Bi;
  outcome: string;
  turns: DailyTurn[];
  check: {
    prompt: Bi;
    options: { id: string; text: Bi; feedback: string }[];
    answer: string;
  };
};
export type DailyCourse = {
  id: string;
  version: number;
  category: string;
  title: string;
  icon: string;
  goal: string;
  context: Bi;
  roles: DailyRole[];
  slots: { id: string; label: string; options: (Bi & { id: string })[] }[];
  paths: DailyPath[];
  phrases: { expression: Bi; use: string }[];
  notes: string[];
  evidence: string[];
};
export type DailyPack = {
  schema_version: number;
  id: string;
  version: number;
  author: string;
  license: string;
  categories: { id: string; title: string }[];
  courses: DailyCourse[];
  coverage: {
    title: string;
    status: string;
    course_ids: string[];
    detail: string;
  }[];
  learning_route: string[];
  disclosure: string;
};
export function fill(
  text: string,
  course: DailyCourse,
  values: Record<string, string>,
  language: "en" | "zh" = "en",
) {
  return text.replace(/\{([a-z][a-z0-9-]*)\}/g, (_, id: string) => {
    const slot = course.slots.find((s) => s.id === id);
    return (
      (slot?.options.find((o) => o.id === values[id]) || slot?.options[0])?.[
        language
      ] || id
    );
  });
}
export function roundKey(
  course: DailyCourse,
  path: DailyPath,
  role: string,
  values: Record<string, string>,
) {
  const source = JSON.stringify([
    path,
    course.roles.find((r) => r.id === role),
  ]);
  return `${course.id}/v${course.version}/${path.id}/${role}/${course.slots
    .filter((s) => source.includes(`{${s.id}}`))
    .map((s) => `${s.id}=${values[s.id] || s.options[0].id}`)
    .join(";")}`;
}
export const DIALOGUE_STORAGE = "wordtree.dialogue.v1";
export type Attempt = {
  first: string;
  spoken: boolean;
  hint: boolean;
  revealed: boolean;
  checks: string[];
};
export type DialogueRound = {
  course: string;
  position: number;
  attempts: Record<string, Attempt>;
  response?: string;
  transfer?: { first: string; revealed: boolean; checks: string[] };
  updated: string;
};
export type DialogueStore = {
  version: 1;
  rounds: Record<string, DialogueRound>;
};
export function parseDialogues(raw: string | null): DialogueStore {
  if (!raw) return { version: 1, rounds: {} };
  if (raw.length > 3_000_000) throw Error("Oversized dialogue storage");
  const v: unknown = JSON.parse(raw);
  if (
    !v ||
    typeof v !== "object" ||
    !("version" in v) ||
    v.version !== 1 ||
    !("rounds" in v) ||
    !v.rounds ||
    typeof v.rounds !== "object" ||
    Array.isArray(v.rounds)
  )
    throw Error("Invalid dialogue storage");
  if (Object.keys(v.rounds).length > 500) throw Error("Too many rounds");
  for (const [key, value] of Object.entries(v.rounds)) {
    const r = value as DialogueRound;
    if (
      key.length > 500 ||
      !r ||
      typeof r.course !== "string" ||
      !Number.isInteger(r.position) ||
      r.position < 0 ||
      r.position > 12 ||
      typeof r.updated !== "string" ||
      !Number.isFinite(Date.parse(r.updated)) ||
      !r.attempts ||
      typeof r.attempts !== "object" ||
      Array.isArray(r.attempts) ||
      Object.keys(r.attempts).length > 12 ||
      (r.response !== undefined && typeof r.response !== "string")
    )
      throw Error("Invalid round");
    for (const a of Object.values(r.attempts))
      if (
        !a ||
        typeof a.first !== "string" ||
        a.first.length > 3000 ||
        typeof a.spoken !== "boolean" ||
        typeof a.hint !== "boolean" ||
        typeof a.revealed !== "boolean" ||
        !validChecks(a.checks)
      )
        throw Error("Invalid attempt");
    if (
      r.transfer &&
      (typeof r.transfer.first !== "string" ||
        r.transfer.first.length > 3000 ||
        typeof r.transfer.revealed !== "boolean" ||
        !validChecks(r.transfer.checks))
    )
      throw Error("Invalid transfer");
  }
  return v as DialogueStore;
}
function validChecks(v: unknown): v is string[] {
  return (
    Array.isArray(v) &&
    v.length <= 4 &&
    v.every((x) => typeof x === "string" && x.length <= 300)
  );
}

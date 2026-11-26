export const PRACTICE_STORAGE_KEY = "wordtree.practice.v1";
export type Outcome = "matched" | "unmatched" | "self" | "revealed";
export type Attempt = { answer: string; outcome: Outcome; assisted: boolean };
export type Entry = {
  draft: string;
  hint: boolean;
  reference: boolean;
  first: Attempt | null;
  latest: Outcome | null;
  attempts: number;
  feedback: boolean;
};
export type PracticeSession = {
  version: 1;
  key: string;
  ids: string[];
  position: number;
  entries: Record<string, Entry>;
  updatedAt: string;
};
export function freshEntry(): Entry {
  return {
    draft: "",
    hint: false,
    reference: false,
    first: null,
    latest: null,
    attempts: 0,
    feedback: false,
  };
}
export function freshSession(key: string, ids: string[]): PracticeSession {
  return {
    version: 1,
    key,
    ids,
    position: 0,
    entries: {},
    updatedAt: new Date().toISOString(),
  };
}
export function normalizeAnswer(value: string) {
  return value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[.!?。！？，,]+$/g, "")
    .trim()
    .replace(/\s+/g, " ");
}
export function submitEntry(entry: Entry, outcome: Outcome): Entry {
  if (entry.feedback) return entry;
  return {
    ...entry,
    first: entry.first ?? {
      answer: entry.draft,
      outcome,
      assisted: entry.hint || entry.reference || outcome === "revealed",
    },
    latest: outcome,
    attempts: Math.min(100, entry.attempts + (outcome === "revealed" ? 0 : 1)),
    feedback: true,
  };
}
const outcomes = new Set(["matched", "unmatched", "self", "revealed"]);
function validOutcome(value: unknown) {
  return value === null || (typeof value === "string" && outcomes.has(value));
}
export function decodeSessions(
  raw: string | null,
): Record<string, PracticeSession> {
  if (!raw) return {};
  if (raw.length > 3_000_000)
    throw new Error("Stored practice data is too large");
  const value: unknown = JSON.parse(raw);
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).length > 60
  )
    throw new Error("Invalid practice record");
  for (const [key, session] of Object.entries(value)) {
    if (!session || typeof session !== "object" || Array.isArray(session))
      throw new Error("Invalid session");
    const s = session as PracticeSession;
    if (
      s.version !== 1 ||
      s.key !== key ||
      key.length > 220 ||
      !Array.isArray(s.ids) ||
      !s.ids.length ||
      s.ids.length > 40 ||
      s.ids.some((id) => typeof id !== "string" || id.length > 220) ||
      new Set(s.ids).size !== s.ids.length ||
      !Number.isInteger(s.position) ||
      s.position < 0 ||
      s.position > s.ids.length ||
      typeof s.updatedAt !== "string" ||
      !Number.isFinite(Date.parse(s.updatedAt)) ||
      !s.entries ||
      typeof s.entries !== "object" ||
      Array.isArray(s.entries)
    )
      throw new Error("Invalid session fields");
    for (const [id, entry] of Object.entries(s.entries)) {
      if (
        !s.ids.includes(id) ||
        !entry ||
        typeof entry !== "object" ||
        typeof entry.draft !== "string" ||
        entry.draft.length > 1200 ||
        typeof entry.hint !== "boolean" ||
        typeof entry.reference !== "boolean" ||
        typeof entry.feedback !== "boolean" ||
        !Number.isInteger(entry.attempts) ||
        entry.attempts < 0 ||
        entry.attempts > 100 ||
        !validOutcome(entry.latest)
      )
        throw new Error("Invalid answer record");
      if (
        entry.first !== null &&
        (!entry.first ||
          typeof entry.first.answer !== "string" ||
          entry.first.answer.length > 1200 ||
          !validOutcome(entry.first.outcome) ||
          entry.first.outcome === null ||
          typeof entry.first.assisted !== "boolean")
      )
        throw new Error("Invalid first attempt");
    }
  }
  return value as Record<string, PracticeSession>;
}

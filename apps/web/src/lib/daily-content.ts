import "server-only";
import { createHash } from "node:crypto";
import bundle from "../../../../data/editorial/daily/conversations-v1.json";
import review from "../../../../data/editorial/daily/conversations-v1.review.json";
import type { DailyPack } from "./dialogues";
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
      .join(",")}}`;
  return JSON.stringify(value);
}
if (
  review.status !== "approved-for-project-publication" ||
  review.method !== "project-source-check" ||
  !Object.values(review.checks).every((v) => v === true) ||
  createHash("sha256").update(canonical(bundle)).digest("hex") !==
    review.canonical_sha256
)
  throw Error("Daily content review mismatch");
export const dailyPack = bundle as DailyPack;

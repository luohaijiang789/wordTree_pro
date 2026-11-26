import "server-only";
import type { components } from "@/lib/generated/api";

export type Collection = components["schemas"]["Collection"];
export type Lesson = components["schemas"]["LessonDetail"];
export type LessonSummary = components["schemas"]["LessonSummary"];
type CollectionList = components["schemas"]["CollectionList"];
type ReadyStatus = components["schemas"]["ReadyStatus"];
const base = process.env.INTERNAL_API_URL || "http://127.0.0.1:8100";

async function read<T>(path: string): Promise<T> {
  const response = await fetch(`${base}/api/v1${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("词库服务暂时不可用");
  return response.json() as Promise<T>;
}
export const getCollections = () =>
  read<CollectionList>("/catalog/collections");
export const getLessons = () =>
  read<components["schemas"]["LessonList"]>("/learning/lessons");
export const getDirectory = (
  options: {
    q?: string;
    collection?: string;
    page?: number;
    category?: "roots" | "pictures" | "concepts";
  } = {},
) => {
  const query = new URLSearchParams({
    category: options.category || "roots",
    page: String(options.page || 1),
    page_size: "12",
  });
  if (options.q) query.set("q", options.q);
  if (options.collection) query.set("collection_id", options.collection);
  return read<components["schemas"]["LessonPage"]>(
    `/learning/directory?${query}`,
  );
};
export async function getLesson(
  collection: string,
  slug: string,
): Promise<Lesson | null> {
  const response = await fetch(
    `${base}/api/v1/learning/lessons/${encodeURIComponent(collection)}/${encodeURIComponent(slug)}`,
    { cache: "no-store", signal: AbortSignal.timeout(5000) },
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("学习内容暂时不可用");
  return response.json();
}
export const getImportedEntries = (
  collectionId: Collection["id"],
  q: string,
  page: number,
) =>
  read<components["schemas"]["EntryPage"]>(
    `/catalog/collections/${collectionId}/entries?${new URLSearchParams({ q, page: String(page), page_size: "20" })}`,
  );
export async function getReadiness(): Promise<ReadyStatus> {
  try {
    const response = await fetch(`${base}/api/v1/health/ready`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (response.status !== 200 && response.status !== 503)
      throw new Error("Unexpected readiness response");
    return (await response.json()) as ReadyStatus;
  } catch {
    return {
      status: "unavailable",
      database: "unavailable",
      migrations: "unavailable",
    };
  }
}

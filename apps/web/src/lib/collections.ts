import type { components } from "@/lib/generated/api";

export const collectionIds = ["ielts", "toefl", "cs"] as const satisfies readonly components["schemas"]["Collection"]["id"][];

export function isUnknownCollectionPath(pathname: string) {
  const segments = pathname.split("/").filter(Boolean);
  return segments[0] === "library" && segments.length > 1 &&
    (segments.length !== 2 || !collectionIds.some(id => id === segments[1]));
}

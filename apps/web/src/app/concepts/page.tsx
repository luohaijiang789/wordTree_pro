import { ConceptDirectory } from "@/components/learning/concept-directory";
export const dynamic = "force-dynamic";
export const metadata = { title: "概念与流程" };
export default async function Concepts({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; collection?: string; page?: string }>;
}) {
  return <ConceptDirectory query={await searchParams} />;
}

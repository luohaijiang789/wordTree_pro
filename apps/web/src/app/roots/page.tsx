import { RootsDirectory } from "@/components/learning/roots-directory";
export const dynamic = "force-dynamic";
export const metadata = { title: "词根词缀学习" };
export default async function Roots({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; collection?: string; page?: string }>;
}) {
  return <RootsDirectory query={await searchParams} />;
}

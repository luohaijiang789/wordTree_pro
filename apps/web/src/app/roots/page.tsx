import { LearningDirectory } from "@/components/learning/directory";
export const dynamic = "force-dynamic";
export const metadata = { title: "词根词缀学习" };
export default function Roots() {
  return <LearningDirectory category="roots" />;
}

import { LearningDirectory } from "@/components/learning/directory";
export const dynamic = "force-dynamic";
export const metadata = { title: "概念与流程" };
export default function Concepts() {
  return <LearningDirectory category="concepts" />;
}

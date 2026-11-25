import { LearningDirectory } from "@/components/learning/directory";
export const dynamic = "force-dynamic";
export const metadata = { title: "看图学英语" };
export default function Pictures() {
  return <LearningDirectory category="pictures" />;
}

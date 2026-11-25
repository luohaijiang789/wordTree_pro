import Link from "next/link";
import { PageHeading } from "@/components/content";
import { Button } from "@/components/ui/button";
export const metadata = { title: "回想练习" };
export default function Review() { return <><PageHeading eyebrow="RECALL · 主动回想" title="给记忆一次重新想起的机会">进入一个主题后，切换“遮挡回想”，先想目标词，再看参考解释。当前不生成到期队列，不记录掌握度。</PageHeading><Button asChild><Link href="/roots">选择一个词族开始</Link></Button></>; }

import Link from "next/link";
import { ArrowUpRight, MessageCircle, Headphones, Repeat2 } from "lucide-react";
import { dailyPack } from "@/lib/daily-content";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
export function DailyDirectory({
  q = "",
  category = "",
}: {
  q?: string;
  category?: string;
}) {
  const query = typeof q === "string" ? q.trim().slice(0, 80) : "";
  const selected = dailyPack.categories.some((c) => c.id === category)
    ? category
    : "";
  const courses = dailyPack.courses.filter(
    (c) =>
      (!selected || c.category === selected) &&
      (!query ||
        JSON.stringify([c.title, c.goal, c.context, c.phrases])
          .toLowerCase()
          .includes(query.toLowerCase())),
  );
  const href = (id: string) =>
    `/concepts?${new URLSearchParams({ ...(query ? { q: query } : {}), ...(id ? { category: id } : {}) })}`;
  return (
    <section className="daily-directory">
      <header className="daily-hero">
        <div>
          <p className="daily-eyebrow">EVERYDAY ENGLISH · SAY IT, USE IT</p>
          <h1>把英语，用进日常。</h1>
          <p>从打招呼到改约时间，练习把一件事说清楚、办成。</p>
          <p className="daily-muted">
            12 个完整场景 · 24 条对话路径 · 双角色练习
          </p>
        </div>
        <div className="daily-hero-route">
          <span>
            <Headphones aria-hidden />
            听懂对方
          </span>
          <span>
            <MessageCircle aria-hidden />
            自己开口
          </span>
          <span>
            <Repeat2 aria-hidden />
            换个条件再说
          </span>
        </div>
      </header>
      <div className="daily-section-heading">
        <h2>今天，你想办成什么事？</h2>
        <Link href="/concepts?track=academic" prefetch={false}>
          学术与技术课程 <ArrowUpRight aria-hidden size={16} />
        </Link>
      </div>
      <form
        action="/concepts"
        className="daily-search"
        role="search"
        aria-label="搜索日常场景"
      >
        <label className="sr-only" htmlFor="daily-search">
          搜索日常场景
        </label>
        <Input
          id="daily-search"
          type="search"
          name="q"
          defaultValue={query}
          placeholder="搜索点餐、购物、问路、电话…"
          maxLength={80}
        />
        {selected && <input type="hidden" name="category" value={selected} />}
        <Button type="submit">查找场景</Button>
        {query && (
          <Link href={href(selected).replace(/q=[^&]*&?/, "")}>清除</Link>
        )}
      </form>
      <nav className="daily-filters" aria-label="日常场景分类">
        {[{ id: "", title: "全部场景" }, ...dailyPack.categories].map((c) => (
          <Button
            key={c.id}
            asChild
            variant={selected === c.id ? "default" : "outline"}
            size="sm"
          >
            <Link
              href={href(c.id)}
              aria-current={selected === c.id ? "page" : undefined}
            >
              {c.title}
            </Link>
          </Button>
        ))}
      </nav>
      <p className="daily-muted">
        {courses.length} 个可练习场景。记录仅存本机；完成自查不代表已掌握。
      </p>
      <div className="daily-grid">
        {courses.map((c, i) => (
          <Link
            prefetch={false}
            className="daily-card"
            href={`/concepts/${c.id}`}
            key={c.id}
          >
            <div className="daily-card-top">
              <span className="daily-number">
                {String(dailyPack.courses.indexOf(c) + 1).padStart(2, "0")}
              </span>
              <span>
                {dailyPack.categories.find((k) => k.id === c.category)?.title}
              </span>
              <ArrowUpRight aria-hidden />
            </div>
            <h3>{c.title}</h3>
            <p>{c.goal}</p>
            <div className="daily-card-paths">
              {c.paths.map((p) => (
                <span key={p.id}>{p.title}</span>
              ))}
            </div>
            <div className="daily-card-footer">
              <span>听读 → 扮演 → 换条件表达</span>
              <strong>进入场景</strong>
            </div>
          </Link>
        ))}
      </div>
      {!courses.length && <p>没有匹配的场景。试试“电话”或清除筛选。</p>}
      <details className="daily-details">
        <summary>怎么练：从看懂到自己说出来</summary>
        <ol>
          {dailyPack.learning_route.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <p>
          可以分多次完成。先练一条路径，再换角色与条件；根据自己的困难安排回练，不承诺固定时间或学习效果。
        </p>
      </details>
      <details className="daily-details">
        <summary>日常任务覆盖清单 · 已提供 12 项，待补 8 项</summary>
        <p>
          这些范例覆盖部分高频任务，不能涵盖所有生活对话。待补项目尚不可练习。
        </p>
        <div className="daily-coverage">
          {dailyPack.coverage.map((c) => (
            <div key={c.title}>
              <span className={c.status === "ready" ? "daily-ready" : ""}>
                {c.status === "ready" ? "可练习" : "待补充"}
              </span>
              <strong>{c.title}</strong>
              <p>{c.detail}</p>
            </div>
          ))}
        </div>
      </details>
      <p className="daily-disclosure">{dailyPack.disclosure}</p>
    </section>
  );
}

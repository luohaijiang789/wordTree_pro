import Link from "next/link";
import { SceneBackdrop } from "./dialogue-scene";
import { sceneFor } from "@/lib/dialogue-scenes";
import {
  ArrowUpRight,
  Coffee,
  Utensils,
  ShoppingBag,
  MapPin,
  TrainFront,
  Hotel,
  CalendarDays,
  Phone,
  Users,
  BriefcaseBusiness,
  LifeBuoy,
  MessagesSquare,
} from "lucide-react";
import { dailyPack } from "@/lib/daily-content";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
const sceneIcons: Record<string, typeof Coffee> = {
  users: Users,
  coffee: Coffee,
  utensils: Utensils,
  shopping: ShoppingBag,
  map: MapPin,
  train: TrainFront,
  hotel: Hotel,
  calendar: CalendarDays,
  phone: Phone,
  message: MessagesSquare,
  briefcase: BriefcaseBusiness,
  help: LifeBuoy,
};
const sceneNames: Record<string, string> = {
  "meet-neighbour": "认识新邻居",
  "cafe-order": "咖啡点单",
  "restaurant-meal": "餐厅用餐",
  "clothes-shopping": "衣物购物",
  "ask-directions": "问路与确认",
  "train-ticket": "买票与延误",
  "hotel-checkin": "酒店入住",
  "make-appointment": "预约与改期",
  "phone-message": "电话留言",
  "make-plans": "约朋友见面",
  "work-clarification": "工作沟通",
  "ask-for-help": "遗失物品求助",
};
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
          <p className="daily-eyebrow">REAL LIFE, REAL CONVERSATIONS</p>
          <h1>日常英语，开口就能用。</h1>
          <p>选一件生活小事，听懂对方，再练习自己的回应。</p>
        </div>
        <Link href="/concepts?track=academic" prefetch={false}>
          学术与技术课程 <ArrowUpRight aria-hidden />
        </Link>
      </header>
      <div className="daily-start">
        <SceneBackdrop
          scene={sceneFor("cafe-order")}
          className="daily-start-backdrop"
        />
        <Coffee aria-hidden />
        <div>
          <strong>从一杯咖啡开始</strong>
          <span>第一次来？先练清楚地说出饮品、杯型和外带。</span>
        </div>
        <Button asChild>
          <Link href="/concepts/cafe-order" prefetch={false}>
            开始这一课 <ArrowUpRight data-icon="inline-end" />
          </Link>
        </Button>
      </div>
      <div className="daily-section-heading">
        <h2>选择一个日常场景</h2>
        <span>12 个场景 · 每课 2 条对话路径</span>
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
        {courses.length} 个可练习场景 · 听一段 → 接一句 → 换条件说
      </p>
      <div className="daily-grid">
        {courses.map((c) => {
          const Icon = sceneIcons[c.icon] || MessagesSquare;
          return (
            <Link
              prefetch={false}
              className="daily-card"
              href={`/concepts/${c.id}`}
              key={c.id}
            >
              <div className="daily-scene-cover">
                <SceneBackdrop
                  scene={sceneFor(c.id)}
                  className="scene-cover-backdrop"
                />
                <span>{sceneFor(c.id).label}里的英语</span>
                <div className="daily-scene-people">
                  {sceneFor(c.id).actors.map((src) => (
                    <img src={src} key={src} alt="" />
                  ))}
                </div>
              </div>
              <div className="daily-card-top">
                <span className="daily-scene-icon">
                  <Icon aria-hidden />
                </span>
                <span>
                  {dailyPack.categories.find((k) => k.id === c.category)?.title}
                </span>
                <ArrowUpRight aria-hidden />
              </div>
              <h3>{sceneNames[c.id] || c.title}</h3>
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
          );
        })}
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
      <details className="daily-details">
        <summary>内容来源与练习记录</summary>
        <p>{dailyPack.disclosure}</p>
      </details>
    </section>
  );
}

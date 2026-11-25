"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isUnknownCollectionPath } from "@/lib/collections";
import {
  BookOpen,
  Bookmark,
  Home,
  LayoutDashboard,
  RotateCcw,
  Sprout,
  UserRound,
} from "lucide-react";

const navigation = [
  { href: "/today", label: "今日学习", short: "今日", icon: Home },
  { href: "/library", label: "词库探索", short: "词库", icon: BookOpen },
  { href: "/review", label: "复习", short: "复习", icon: RotateCcw },
  { href: "/notebook", label: "生词本", short: "生词本", icon: Bookmark },
  { href: "/workbench", label: "工作台", short: "我的", icon: LayoutDashboard },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const browserPath = usePathname();
  // A rewritten 404 must use the same navigation state during SSR and hydration.
  const pathname = isUnknownCollectionPath(browserPath) ? "/not-found" : browserPath;
  const current = navigation.find((item) => pathname.startsWith(item.href));
  function links(mobile = false) {
    return navigation
      .filter((item) => !mobile || item.href !== "/notebook")
      .map((item) => {
        const active =
          pathname.startsWith(item.href) ||
          (mobile && item.href === "/workbench" && pathname === "/notebook");
        return (
          <Link
            key={item.href}
            href={item.href}
            className="nav-link"
            data-active={active}
            aria-current={active ? "page" : undefined}
          >
            <item.icon aria-hidden="true" />
            <span>{mobile ? item.short : item.label}</span>
          </Link>
        );
      });
  }
  return (
    <div className="app-layout">
      <a className="skip-link" href="#main-content">
        跳到主要内容
      </a>
      <aside className="desktop-sidebar">
        <Link href="/today" className="brand" aria-label="WordTree 今日学习">
          <span className="brand-symbol">w</span>WordTree
        </Link>
        <p className="sidebar-caption">让词汇生根，让理解发生。</p>
        <nav aria-label="主导航" className="main-nav">
          {links()}
        </nav>
        <div className="sidebar-note">
          <Sprout className="text-primary" aria-hidden="true" />
          <strong>从联系中记住单词</strong>
          <p>词族、语境、图示与回想，连接每一次学习。</p>
        </div>
        <Link href="/status" className="sidebar-meta">
          课程筹备中 <span aria-hidden="true">↗</span>
        </Link>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div className="breadcrumb">
            <span>学习空间</span>
            <span aria-hidden="true">/</span>
            <strong>{current?.label || "服务状态"}</strong>
          </div>
          <Link href="/today" className="brand mobile-brand">
            <span className="brand-symbol">w</span>WordTree
          </Link>
          <div className="topbar-right">
            <span>雅思 · 托福 · 计算机英语</span>
            <span className="visitor-mark" aria-label="访客浏览">
              <UserRound size={18} aria-hidden="true" />
            </span>
          </div>
        </header>
        <main id="main-content" className="page-content">
          {children}
          <footer className="page-footer">
            <span>WordTree · 把单词放回知识的联系中</span>
            <Link href="/status">服务状态</Link>
          </footer>
        </main>
      </div>
      <nav aria-label="手机导航" className="mobile-nav">
        {links(true)}
      </nav>
    </div>
  );
}

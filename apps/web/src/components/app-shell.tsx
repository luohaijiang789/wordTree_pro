"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Home,
  Sprout,
  Image,
  GitBranch,
  MessageCircle,
  PencilLine,
} from "lucide-react";
import { isUnknownCollectionPath } from "@/lib/collections";
const navigation = [
  { href: "/today", label: "学习首页", short: "首页", icon: Home },
  { href: "/pictures", label: "看图学英语", short: "看图", icon: Image },
  { href: "/roots", label: "词根词缀", short: "词根", icon: GitBranch },
  {
    href: "/concepts",
    label: "日常场景对话",
    short: "对话",
    icon: MessageCircle,
  },
  { href: "/practice", label: "语境应用", short: "应用", icon: PencilLine },
];
export function AppShell({ children }: { children: React.ReactNode }) {
  const browserPath = usePathname();
  const pathname = isUnknownCollectionPath(browserPath)
    ? "/not-found"
    : browserPath;
  const current = navigation.find((item) => pathname.startsWith(item.href));
  function links(mobile = false) {
    return navigation.map((item) => (
      <Link
        key={item.href}
        href={item.href}
        className="nav-link"
        data-active={pathname.startsWith(item.href)}
        aria-current={pathname.startsWith(item.href) ? "page" : undefined}
      >
        <item.icon aria-hidden="true" />
        <span>{mobile ? item.short : item.label}</span>
      </Link>
    ));
  }
  if (/^\/concepts\/[^/]+$/.test(pathname))
    return (
      <div className="conversation-shell">
        <a className="skip-link" href="#main-content">
          跳到主要内容
        </a>
        <main id="main-content">{children}</main>
      </div>
    );
  return (
    <div className="app-layout">
      <a className="skip-link" href="#main-content">
        跳到主要内容
      </a>
      <aside className="desktop-sidebar">
        <Link href="/today" className="brand" aria-label="WordTree 学习首页">
          <span className="brand-symbol">w</span>WordTree
        </Link>
        <p className="sidebar-caption">让词汇生根，让理解发生。</p>
        <nav aria-label="主导航" className="main-nav">
          {links()}
          <Link
            href="/library"
            className="nav-link"
            data-active={pathname.startsWith("/library")}
          >
            <BookOpen aria-hidden="true" />
            词表与方向
          </Link>
        </nav>
        <div className="sidebar-note">
          <Sprout className="text-primary" aria-hidden="true" />
          <strong>先理解，再记忆</strong>
          <p>从一幅图、一段词族或一个场景开始，无需账号。</p>
        </div>
        <Link href="/status" className="sidebar-meta">
          服务状态 ↗
        </Link>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div className="breadcrumb">
            <span>学习空间</span>
            <span aria-hidden="true">/</span>
            <strong>
              {current?.label ||
                (pathname.startsWith("/library") ? "词表与方向" : "学习空间")}
            </strong>
          </div>
          <Link href="/today" className="brand mobile-brand">
            <span className="brand-symbol">w</span>WordTree
          </Link>
          <div className="topbar-right">
            <span>日常 · 雅思 · 托福 · 专业英语</span>
            <span className="visitor-mark" aria-label="直接学习，无需账号">
              <Sprout size={18} aria-hidden="true" />
            </span>
          </div>
        </header>
        <main id="main-content" className="page-content">
          {children}
          <footer className="page-footer">
            <span>WordTree · 把单词放回知识的联系中</span>
            <Link href="/library">词表查询</Link>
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

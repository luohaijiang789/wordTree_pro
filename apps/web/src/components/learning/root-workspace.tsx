"use client";
import { useMemo, useState } from "react";
import { ArrowRight, Expand, Eye, EyeOff, PanelRight, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { Lesson } from "@/lib/api";
import { MermaidMap } from "./mermaid-map";
import {
  lessonTree,
  treeScope,
  treeWord,
  treeLabel,
  rulePath,
} from "./rule-path";

export function RootWorkspace({
  lesson,
  selected,
  onSelect,
  open,
  onOpenChange,
}: {
  lesson: Lesson;
  selected: number;
  onSelect: (index: number) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [cluster, setCluster] = useState("");
  const [branch, setBranch] = useState("");
  const tree = lessonTree(lesson);
  const rootNode = tree?.nodes.find((node) => node.id === tree.root_id);
  const rootWord = tree && treeWord(lesson, tree.root_id);
  const root = rootWord?.word || rootNode?.title;
  const rootMeaning = rootWord?.definition_zh || rootNode?.meaning;
  const [hideChinese, setHideChinese] = useState(false);
  const [details, setDetails] = useState(false);
  const [search, setSearch] = useState("");
  const scoped = useMemo(() => {
    if (tree && branch) return treeScope(lesson, branch);
    const group = lesson.diagram.clusters?.find((item) => item.id === cluster);
    if (!group) return lesson;
    const included = new Set(group.words.map((word) => word.toLowerCase()));
    return {
      ...lesson,
      words: lesson.words.filter((word) =>
        included.has(word.word.toLowerCase()),
      ),
      diagram: {
        ...lesson.diagram,
        nodes: lesson.diagram.nodes.filter((node) =>
          included.has(node.word.toLowerCase()),
        ),
        edges: lesson.diagram.edges.filter(
          (edge) =>
            included.has(edge.source.toLowerCase()) &&
            included.has(edge.target.toLowerCase()),
        ),
        clusters: [group],
      },
    };
  }, [lesson, cluster, branch, Boolean(tree)]);
  const word = lesson.words[selected];
  const path = rulePath(lesson, word.word);
  const note = lesson.diagram.teaching?.[word.word.toLowerCase()];
  const query = search.trim().toLowerCase();
  const navigableWords = query
    ? lesson.words.filter(
        (item) =>
          item.word.toLowerCase().includes(query) ||
          item.definition_zh.includes(query),
      )
    : scoped.words;
  function selectFromNavigation(id: string) {
    if (!scoped.words.some((item) => item.id === id)) {
      setBranch("");
      setCluster("");
    }
    setDetails(true);
    onSelect(lesson.words.findIndex((item) => item.id === id));
  }
  function selectWord(index: number) {
    setDetails(true);
    onSelect(
      lesson.words.findIndex((word) => word.id === scoped.words[index].id),
    );
  }
  function selectBranch(id: string) {
    const next = treeScope(lesson, id);
    setBranch(id === tree?.root_id ? "" : id);
    setDetails(false);
    const first =
      treeWord(lesson, id) ||
      next.words.find((item) =>
        rulePath(lesson, item.word).some((edge) => edge.target === id),
      ) ||
      next.words[0];
    if (first) onSelect(lesson.words.findIndex((item) => item.id === first.id));
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Expand data-icon="inline-start" />
          全页导图学习
        </Button>
      </DialogTrigger>
      <DialogContent
        className="root-workspace"
        showCloseButton={false}
        fullPage
        data-rule-tree={Boolean(root)}
      >
        <header className="root-workspace-header">
          <div>
            <DialogTitle className={root ? "root-workspace-title" : undefined}>
              {root ? (
                <>
                  <span className="workspace-root-word">{root}</span>
                  <span className="root-workspace-meta">
                    {lesson.words.length} 词
                  </span>
                </>
              ) : (
                lesson.title
              )}
            </DialogTitle>
            <DialogDescription className={root ? "sr-only" : undefined}>
              {root
                ? `从 ${root} 出发，沿箭头理解每一步变化 · Esc 返回`
                : "先看全局，再分组学习 · 图卡两行 · Esc 返回"}
            </DialogDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setHideChinese(!hideChinese)}
            >
              {hideChinese ? (
                <Eye data-icon="inline-start" />
              ) : (
                <EyeOff data-icon="inline-start" />
              )}
              {hideChinese ? "显示中文" : "遮住中文"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              aria-pressed={details}
              onClick={() => setDetails(!details)}
            >
              <PanelRight data-icon="inline-start" />
              词条说明
            </Button>
            <DialogClose asChild>
              <Button variant="outline" size="sm">
                <X data-icon="inline-start" />
                退出全页
              </Button>
            </DialogClose>
          </div>
        </header>
        {!root && (
          <nav className="root-workspace-groups" aria-label="按学习分区查看">
            {[
              { id: "", label: "全部", words: lesson.words },
              ...(lesson.diagram.clusters || []),
            ].map((group) => (
              <Button
                key={group.id}
                variant={cluster === group.id ? "secondary" : "ghost"}
                aria-pressed={cluster === group.id}
                onClick={() => {
                  setCluster(group.id);
                  if (group.id)
                    onSelect(
                      lesson.words.findIndex(
                        (word) =>
                          word.word.toLowerCase() ===
                          String(group.words[0]).toLowerCase(),
                      ),
                    );
                }}
              >
                {group.label} · {group.words.length}
              </Button>
            ))}
          </nav>
        )}
        {tree && tree.nodes.length > 10 && (
          <nav className="root-branch-nav" aria-label="按树形分支查看">
            <Button
              variant={!branch ? "secondary" : "ghost"}
              aria-pressed={!branch}
              onClick={() => setBranch("")}
            >
              全图 · {lesson.words.length} 词
            </Button>
            {tree.edges
              .filter((edge) => edge.source === tree.root_id)
              .map((edge) => (
                <Button
                  key={edge.target}
                  variant={branch === edge.target ? "secondary" : "ghost"}
                  aria-pressed={branch === edge.target}
                  onClick={() => selectBranch(edge.target)}
                >
                  {edge.basis === "grouping"
                    ? edge.label
                    : treeLabel(lesson, edge.target)}
                </Button>
              ))}
          </nav>
        )}
        <div className="root-workspace-body" data-details={details}>
          <MermaidMap
            key={`${cluster}:${branch}`}
            overview
            onBranch={selectBranch}
            lesson={scoped}
            selected={Math.max(
              0,
              scoped.words.findIndex((item) => item.id === word.id),
            )}
            hideChinese={hideChinese}
            onSelect={selectWord}
          />
          {details && (
            <aside
              className="root-workspace-detail"
              aria-label="全页词条说明"
              aria-live="polite"
            >
              {root && <p className="root-detail-kicker">当前词条</p>}
              <h2>{word.word}</h2>
              <p>
                {word.pos}
                {!hideChinese && ` · ${word.definition_zh}`}
              </p>
              {root && (
                <section className="word-rule-path" aria-label="构词规则路径">
                  <h3>{path.length ? "这一步怎样变化？" : "从这个词出发"}</h3>
                  {path.length ? (
                    <ol>
                      {path.map((edge, index) => (
                        <li key={edge.target}>
                          <div className="rule-word-pair">
                            {treeWord(lesson, edge.source) ? (
                              <Button
                                variant="ghost"
                                onClick={() =>
                                  onSelect(
                                    lesson.words.findIndex(
                                      (item) =>
                                        item.word.toLowerCase() ===
                                        treeWord(
                                          lesson,
                                          edge.source,
                                        )?.word.toLowerCase(),
                                    ),
                                  )
                                }
                              >
                                {treeLabel(lesson, edge.source)}
                              </Button>
                            ) : (
                              <strong>{treeLabel(lesson, edge.source)}</strong>
                            )}
                            <ArrowRight aria-hidden="true" />
                            <strong>{treeLabel(lesson, edge.target)}</strong>
                          </div>
                          <p className="rule-step-label">
                            <span className="rule-step-number">
                              {index + 1}
                            </span>
                            {edge.label}
                          </p>
                          <p>{edge.explanation}</p>
                          {edge.basis === "historical" && (
                            <Badge variant="outline">历史形式关联</Badge>
                          )}
                          {edge.evidence?.map((url) => (
                            <a
                              className="rule-source-link"
                              href={url}
                              key={url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              查看关系来源
                            </a>
                          ))}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p>
                      先理解 {root} 的“{rootMeaning}
                      ”义，再顺着箭头比较词性或意义的变化。
                    </p>
                  )}
                </section>
              )}
              <section className={root ? "root-word-example" : undefined}>
                {root && <h3>放进句子</h3>}
                <p lang="en">{word.example_en}</p>
                {!hideChinese && <p>{word.example_zh}</p>}
              </section>
              <section className={root ? "root-word-memory" : undefined}>
                <h3>帮助记忆</h3>
                <p>{note?.memory}</p>
              </section>
              {note?.caution && (
                <p className={root ? "root-word-caution" : undefined}>
                  {note.caution}
                </p>
              )}
              {root ? (
                <details className="root-word-origin">
                  <summary>词源与边界说明</summary>
                  {note?.origin_note && <p>{note.origin_note}</p>}
                  <p>{lesson.diagram.note}</p>
                </details>
              ) : (
                <>
                  {note?.origin_note && (
                    <>
                      <h3>词源与形式边界</h3>
                      <p>{note.origin_note}</p>
                    </>
                  )}
                  <p className="text-muted-foreground">{lesson.diagram.note}</p>
                </>
              )}
            </aside>
          )}
        </div>
        <div className="root-workspace-words" aria-label="全页词条列表">
          <FieldGroup className="root-word-search">
            <Field orientation="horizontal">
              <FieldLabel htmlFor="tree-word-query" className="sr-only">
                查找本课单词
              </FieldLabel>
              <Input
                id="tree-word-query"
                className="h-8"
                type="search"
                value={search}
                maxLength={80}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="查找单词或中文"
              />
            </Field>
          </FieldGroup>
          {root && <span className="root-word-nav-label">词条导航</span>}
          {navigableWords.map((item) => (
            <Button
              key={item.id}
              variant={word.id === item.id ? "secondary" : "ghost"}
              aria-pressed={word.id === item.id}
              onClick={() => selectFromNavigation(item.id)}
            >
              {item.word}
            </Button>
          ))}
          {query && (
            <span role="status" className="root-search-result">
              {navigableWords.length
                ? `${navigableWords.length} 个匹配`
                : "没有匹配的单词"}
            </span>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

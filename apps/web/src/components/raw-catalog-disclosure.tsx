"use client";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Keep raw dictionary reads out of ordinary course visits and prefetches. */
export function RawCatalogDisclosure({
  loaded,
  children,
}: {
  loaded: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(loaded);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  useEffect(() => setOpen(loaded), [loaded]);
  return (
    <details
      className="raw-catalog-section"
      open={open}
      onToggle={(event) => {
        const next = event.currentTarget.open;
        setOpen(next);
        if (next && !loaded && !pending) {
          const query = new URLSearchParams(params);
          query.set("raw", "1");
          startTransition(() =>
            router.replace(`${pathname}?${query}`, { scroll: false }),
          );
        }
      }}
    >
      <summary>原始词表查询（尚未教学审核）</summary>
      {loaded ? children : open && <p role="status">正在加载原始词表…</p>}
    </details>
  );
}

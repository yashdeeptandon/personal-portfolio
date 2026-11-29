"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";

/** URL-synced search box: debounced `?q=` so results are server-rendered and shareable. */
export default function BlogSearch({ initialQuery = "" }: { initialQuery?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(initialQuery);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = useRef(initialQuery);

  useEffect(() => {
    setValue(initialQuery);
    last.current = initialQuery;
  }, [initialQuery]);

  const commit = (q: string) => {
    if (q === last.current) return;
    last.current = q;
    const sp = new URLSearchParams(searchParams.toString());
    if (q) sp.set("q", q);
    else sp.delete("q");
    sp.delete("page");
    const qs = sp.toString();
    startTransition(() => router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false }));
  };

  const onChange = (q: string) => {
    setValue(q);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => commit(q.trim()), 350);
  };

  return (
    <form
      role="search"
      className="relative"
      onSubmit={(e) => {
        e.preventDefault();
        if (timer.current) clearTimeout(timer.current);
        commit(value.trim());
      }}
    >
      <label htmlFor="blog-search" className="sr-only">
        Search articles
      </label>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        id="blog-search"
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search articles"
        autoComplete="off"
        className="h-12 w-full border border-border bg-transparent pr-12 pl-11 text-foreground placeholder:text-ink-mute transition-colors focus:border-foreground focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            setValue("");
            commit("");
          }}
          aria-label="Clear search"
          className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
        >
          <X aria-hidden className="size-4" />
        </button>
      ) : null}
      {pending && (
        <span aria-hidden className="absolute top-1/2 right-4 block size-2 -translate-y-1/2 bg-foreground animate-blink" />
      )}
    </form>
  );
}

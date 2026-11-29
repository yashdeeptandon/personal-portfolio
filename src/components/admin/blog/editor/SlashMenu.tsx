"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ReactRenderer } from "@tiptap/react";
import { computePosition, flip, offset, shift } from "@floating-ui/dom";
import type { SuggestionKeyDownProps } from "@tiptap/suggestion";
import type { SlashItem, SlashSuggestionProps } from "./slash-command";

export interface SlashMenuHandle {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

const SlashMenu = forwardRef<SlashMenuHandle, SlashSuggestionProps>(function SlashMenu({ items, command, query }, ref) {
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => setIndex(0), [items]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [index]);

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (event.key === "ArrowUp") {
        setIndex((i) => (i + items.length - 1) % Math.max(items.length, 1));
        return true;
      }
      if (event.key === "ArrowDown") {
        setIndex((i) => (i + 1) % Math.max(items.length, 1));
        return true;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        if (items[index]) command(items[index]);
        return true;
      }
      return false;
    },
  }));

  if (items.length === 0) {
    return (
      <div className="w-72 border border-border bg-popover p-3 text-popover-foreground shadow-none">
        <p className="micro-cap text-muted-foreground">No blocks match “{query}”</p>
      </div>
    );
  }

  const groups = items.reduce<Record<string, SlashItem[]>>((acc, item) => {
    (acc[item.group] ??= []).push(item);
    return acc;
  }, {});

  let running = -1;
  return (
    <div
      ref={listRef}
      role="listbox"
      aria-label="Insert block"
      className="max-h-80 w-72 overflow-y-auto border border-border bg-popover py-1 text-popover-foreground"
    >
      {Object.entries(groups).map(([group, groupItems]) => (
        <div key={group}>
          <p className="px-3 pt-2 pb-1 micro-cap text-ink-mute">{group}</p>
          {groupItems.map((item) => {
            running += 1;
            const i = running;
            const active = i === index;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={active}
                data-index={i}
                onMouseEnter={() => setIndex(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => command(item)}
                className={`flex w-full items-center gap-3 px-3 py-2 text-left transition-colors ${active ? "bg-foreground text-background" : "hover:bg-surface"}`}
              >
                <span className={`flex size-8 shrink-0 items-center justify-center border ${active ? "border-background/40" : "border-border"}`}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm">{item.title}</span>
                  <span className={`block truncate text-xs ${active ? "text-background/70" : "text-muted-foreground"}`}>{item.description}</span>
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
});

export default SlashMenu;

/** Suggestion `render()` factory: mounts SlashMenu with Floating UI positioning. */
export function renderSlashMenu() {
  let renderer: ReactRenderer<SlashMenuHandle, SlashSuggestionProps> | null = null;
  let container: HTMLDivElement | null = null;

  const position = (clientRect?: (() => DOMRect | null) | null) => {
    if (!container || !clientRect) return;
    const rect = clientRect();
    if (!rect) return;
    const virtual = { getBoundingClientRect: () => rect };
    computePosition(virtual, container, {
      placement: "bottom-start",
      strategy: "fixed",
      middleware: [offset(8), flip({ padding: 8 }), shift({ padding: 8 })],
    }).then(({ x, y }) => {
      if (!container) return;
      container.style.left = `${x}px`;
      container.style.top = `${y}px`;
    });
  };

  return {
    onStart: (props: SlashSuggestionProps) => {
      renderer = new ReactRenderer(SlashMenu, { props, editor: props.editor });
      container = document.createElement("div");
      container.style.position = "fixed";
      container.style.zIndex = "60";
      container.appendChild(renderer.element);
      document.body.appendChild(container);
      position(props.clientRect);
    },
    onUpdate: (props: SlashSuggestionProps) => {
      renderer?.updateProps(props);
      position(props.clientRect);
    },
    onKeyDown: (props: SuggestionKeyDownProps) => {
      if (props.event.key === "Escape") return true;
      return renderer?.ref?.onKeyDown(props) ?? false;
    },
    onExit: () => {
      renderer?.destroy();
      container?.remove();
      renderer = null;
      container = null;
    },
  };
}

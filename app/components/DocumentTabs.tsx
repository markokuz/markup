"use client";

import { useEffect, useRef, useState } from "react";
import { FloatingMenu } from "@/app/components/FloatingMenu";
import { ScrollHint, useScrollHints } from "@/app/components/ScrollHint";
import { useAppDispatch, useAppState } from "@/app/context/AppContext";
import { ACCEPTED_FILE_TYPES } from "@/app/utils/fileTypes";
import { PROJECT_ACCEPT } from "@/app/utils/projectFile";
import { openInputFiles, pickAndOpenFile } from "@/app/utils/openFile";
import { pruneTabScroll } from "@/app/utils/tabScroll";
import { TAB_DRAG_TYPE } from "@/app/utils/tabState";

export function DocumentTabs() {
  const { tabs, activeTabId, splitTabIds, splitSync } = useAppState();
  const dispatch = useAppDispatch();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const draggedIdRef = useRef<string | null>(null);
  /** Where a dragged tab would land: before this index (0..tabs.length). */
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [menu, setMenu] = useState<{ tabId: string; x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("wheel", close, { passive: true });
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("wheel", close);
      window.removeEventListener("resize", close);
    };
  }, [menu]);
  useEffect(() => {
    pruneTabScroll(tabs.map((tab) => tab.id));
  }, [tabs]);

  const { scrollRef, overflow, updateOverflow, scrollBy } = useScrollHints("x", tabs.length);

  // A tab opened or switched to past the edge would otherwise stay out of sight. Not on
  // every tab count change: closing another tab mustn't slide the row out from under the mouse.
  const activeTabRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    activeTabRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    updateOverflow();
  }, [activeTabId, updateOverflow]);

  if (tabs.length === 0) return null;

  const endDrag = () => {
    draggedIdRef.current = null;
    setDropIndex(null);
  };

  const renderTab = (tab: (typeof tabs)[0], index: number) => {
    const isActive = tab.id === activeTabId;
    // Shown on split view's other side.
    const isOtherSide = !isActive && !!splitTabIds?.includes(tab.id);
    // The file Ctrl+S writes to: a renamed Save as, or the .mkup being edited.
    const label = tab.projectHandle?.name ?? tab.fileName ?? "Untitled";
    const requestClose = () => dispatch({ type: "REQUEST_CLOSE_TAB", tabId: tab.id });

    return (
      <div
        key={tab.id}
        ref={isActive ? activeTabRef : undefined}
        // One width, so the next tab's close button lands where the last one was and a row of
        // tabs can be closed by clicking one spot. The margin clears the fade at the row's edge.
        className={`group flex w-[220px] shrink-0 scroll-mx-8 items-center rounded-md text-sm transition ${
          isActive
            ? "border border-border bg-surface text-text-primary shadow-sm"
            : isOtherSide
              ? "border border-border text-text-primary"
              : "border border-transparent text-text-secondary hover:bg-surface-muted hover:text-text-primary"
        }`}
        style={{
          boxShadow:
            [
              isActive && "inset 0 -2px 0 0 var(--accent)",
              dropIndex === index && "inset 2px 0 0 0 var(--accent)",
              dropIndex === index + 1 && index === tabs.length - 1 && "inset -2px 0 0 0 var(--accent)",
            ]
              .filter(Boolean)
              .join(", ") || undefined,
        }}
        onAuxClick={(event) => {
          if (event.button === 1) requestClose();
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          setMenu({ tabId: tab.id, x: event.clientX, y: event.clientY });
        }}
        draggable
        onDragStart={(event) => {
          draggedIdRef.current = tab.id;
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", label);
          // Dropped on the document area, it opens split view.
          event.dataTransfer.setData(TAB_DRAG_TYPE, tab.id);
        }}
        onDragOver={(event) => {
          if (!draggedIdRef.current) return;
          event.preventDefault();
          event.stopPropagation();
          const rect = event.currentTarget.getBoundingClientRect();
          setDropIndex(event.clientX < rect.left + rect.width / 2 ? index : index + 1);
        }}
        onDrop={(event) => {
          const draggedId = draggedIdRef.current;
          if (!draggedId || dropIndex === null) return;
          // Tab drags never reach the window's open-file drop handler.
          event.preventDefault();
          event.stopPropagation();
          const from = tabs.findIndex((t) => t.id === draggedId);
          dispatch({
            type: "MOVE_TAB",
            tabId: draggedId,
            toIndex: dropIndex > from ? dropIndex - 1 : dropIndex,
          });
          endDrag();
        }}
        onDragEnd={endDrag}
      >
        <button
          type="button"
          className="min-w-0 flex-1 truncate px-3 py-1.5 text-left"
          title={`${tab.dirty ? `${label} (unsaved changes)` : label}${
            tabs.length > 1 ? " · right-click or drag onto the page to view side by side" : ""
          }`}
          onClick={() => dispatch({ type: "SWITCH_TAB", tabId: tab.id })}
        >
          {label}
        </button>
        <button
          type="button"
          className={`group/close relative mr-1 rounded p-1 text-text-muted transition hover:bg-surface-muted hover:text-text-primary ${
            isActive || tab.dirty ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
          aria-label={tab.dirty ? `Close ${label} (unsaved changes)` : `Close ${label}`}
          title="Close tab"
          onClick={(event) => {
            event.stopPropagation();
            requestClose();
          }}
        >
          {tab.dirty && (
            <span
              aria-hidden
              className="absolute inset-0 m-auto h-2 w-2 rounded-full bg-text-secondary group-hover/close:hidden"
            />
          )}
          <svg
            viewBox="0 0 16 16"
            className={`h-3.5 w-3.5 ${tab.dirty ? "invisible group-hover/close:visible" : ""}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </div>
    );
  };

  const renderMenu = ({ tabId, x, y }: { tabId: string; x: number; y: number }) => {
    const run = (action: Parameters<typeof dispatch>[0]) => () => {
      dispatch(action);
      setMenu(null);
    };
    const items = [
      tabs.length > 1 &&
        splitTabIds?.[0] !== tabId && { label: "Open on the left", run: run({ type: "OPEN_SPLIT", tabId, side: "left" }) },
      tabs.length > 1 &&
        splitTabIds?.[1] !== tabId && { label: "Open on the right", run: run({ type: "OPEN_SPLIT", tabId, side: "right" }) },
      splitTabIds && { label: "Close split view", run: run({ type: "CLOSE_SPLIT" }) },
      { label: "Close tab", run: run({ type: "REQUEST_CLOSE_TAB", tabId }) },
    ].filter((item) => !!item);
    return (
      <FloatingMenu x={x + 4} y={y + 4} menuRef={menuRef}>
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            className="flex w-full items-center rounded-md px-3 py-1.5 text-left text-sm text-text-primary hover:bg-surface-muted"
            onClick={item.run}
          >
            {item.label}
          </button>
        ))}
      </FloatingMenu>
    );
  };

  return (
    <div className="flex items-center gap-1 border-b border-border bg-surface px-2">
      <div className="relative min-w-0">
        <div
          ref={scrollRef}
          onScroll={updateOverflow}
          onWheel={(event) => {
            // A mouse wheel only goes up and down; here that should move along the row.
            event.currentTarget.scrollLeft += event.deltaY;
          }}
          className="flex items-center gap-0.5 overflow-x-auto py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map(renderTab)}
        </div>
        {overflow.start && <ScrollHint direction="left" title="More tabs to the left" onClick={() => scrollBy(-1)} />}
        {overflow.end && <ScrollHint direction="right" title="More tabs to the right" onClick={() => scrollBy(1)} />}
      </div>
      <button
        type="button"
        className="btn-secondary shrink-0 px-2.5 py-1.5 text-sm"
        title="Open another file"
        onClick={() => void pickAndOpenFile(dispatch, fileInputRef.current, tabs)}
      >
        +
      </button>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={`${ACCEPTED_FILE_TYPES},${PROJECT_ACCEPT}`}
        className="hidden"
        onChange={(event) => void openInputFiles(event.target, dispatch)}
      />
      {splitTabIds && (
        <div className="ml-auto flex shrink-0 items-center gap-1 py-1.5">
          <button
            type="button"
            aria-pressed={splitSync}
            title="Scroll and zoom both sides together"
            onClick={() => dispatch({ type: "SET_SPLIT_SYNC", sync: !splitSync })}
            className={`flex h-7 items-center gap-1.5 rounded-md border bg-surface px-2.5 text-xs transition hover:bg-surface-muted ${
              splitSync ? "border-accent text-accent" : "border-border text-text-secondary hover:text-text-primary"
            }`}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M2 5h10.5M10 2.5 12.5 5 10 7.5M14 11H3.5M6 8.5 3.5 11 6 13.5" />
            </svg>
            Sync
          </button>
          <button
            type="button"
            title="Close split view"
            onClick={() => dispatch({ type: "CLOSE_SPLIT" })}
            className="flex h-7 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs text-text-secondary transition hover:bg-surface-muted hover:text-text-primary"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
              <path d="M8 2.5v11" strokeDasharray="2 1.5" />
            </svg>
            Unsplit
          </button>
        </div>
      )}
      {menu && renderMenu(menu)}
    </div>
  );
}

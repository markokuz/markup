"use client";

import { useRef, useState } from "react";
import { PdfViewer } from "@/app/components/PdfCanvas";
import { TabPane, useAppDispatch, useAppState } from "@/app/context/AppContext";
import { setSyncLeader } from "@/app/utils/splitSync";
import { TAB_DRAG_TYPE } from "@/app/utils/tabState";

/** Narrowest a side can be dragged to, as a share of the area. */
const MIN_SIDE_SHARE = 0.2;

function PaneViewer() {
  const { activeTabId, page } = useAppState();
  // A fresh viewer per sheet: nothing about one page's view carries over to the next.
  return <PdfViewer key={activeTabId ? `${activeTabId}:${page}` : "empty"} />;
}

function Side({ tabId, share }: { tabId: string; share: number }) {
  const { activeTabId } = useAppState();
  const dispatch = useAppDispatch();
  const focused = tabId === activeTabId;
  return (
    <div
      // The accent line marks the side the toolbar, keys and Markups panel act on.
      className={`flex min-h-0 min-w-0 flex-col border-t-2 ${focused ? "border-accent" : "border-transparent"}`}
      style={{ flex: `${share} 1 0` }}
      onPointerEnter={() => setSyncLeader(tabId)}
      onPointerDownCapture={() => {
        setSyncLeader(tabId);
        // Focus first, so the same click already works with this side's markups.
        if (!focused) dispatch({ type: "SWITCH_TAB", tabId });
      }}
    >
      <TabPane tabId={tabId}>
        <PaneViewer />
      </TabPane>
    </div>
  );
}

/** The document area: one viewer, or two side by side, and the drop zones for a dragged tab. */
export function ViewerArea() {
  const { tabs, splitTabIds } = useAppState();
  const dispatch = useAppDispatch();
  const areaRef = useRef<HTMLDivElement>(null);
  /** Left side's share of the width. */
  const [ratio, setRatio] = useState(0.5);
  const [dropSide, setDropSide] = useState<"left" | "right" | null>(null);

  const sideAt = (clientX: number): "left" | "right" => {
    const rect = areaRef.current!.getBoundingClientRect();
    return clientX < rect.left + rect.width / 2 ? "left" : "right";
  };

  return (
    <div
      ref={areaRef}
      className="relative flex min-h-0 min-w-0 flex-1"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(TAB_DRAG_TYPE) || tabs.length < 2) return;
        event.preventDefault();
        event.stopPropagation();
        setDropSide(sideAt(event.clientX));
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropSide(null);
      }}
      onDrop={(event) => {
        const tabId = event.dataTransfer.getData(TAB_DRAG_TYPE);
        setDropSide(null);
        if (!tabId) return;
        // A tab is never a file to open.
        event.preventDefault();
        event.stopPropagation();
        dispatch({ type: "OPEN_SPLIT", tabId, side: sideAt(event.clientX) });
      }}
    >
      {splitTabIds ? (
        <>
          <Side tabId={splitTabIds[0]} share={ratio} />
          <div
            role="separator"
            aria-orientation="vertical"
            title="Drag to resize · double-click to even out"
            className="w-1.5 shrink-0 cursor-col-resize bg-border transition-colors hover:bg-accent"
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
              const rect = areaRef.current!.getBoundingClientRect();
              const share = (event.clientX - rect.left) / rect.width;
              setRatio(Math.min(1 - MIN_SIDE_SHARE, Math.max(MIN_SIDE_SHARE, share)));
            }}
            onDoubleClick={() => setRatio(0.5)}
          />
          <Side tabId={splitTabIds[1]} share={1 - ratio} />
        </>
      ) : (
        <PaneViewer />
      )}
      {dropSide && (
        <div
          className={`pointer-events-none absolute inset-y-0 z-40 flex w-1/2 items-center justify-center border-2 border-dashed border-accent bg-accent/10 ${
            dropSide === "left" ? "left-0" : "right-0"
          }`}
        >
          <span className="rounded-md bg-surface px-3 py-1.5 text-sm font-medium text-accent shadow">
            Open on the {dropSide}
          </span>
        </div>
      )}
    </div>
  );
}

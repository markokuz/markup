import type { Point2D } from "@/app/types";

/** A split-view side's view centre, as a fraction (0..1) of its page's width and height. */
type SyncedPane = { getCentre: () => Point2D | null; setCentre: (centre: Point2D) => void };

const panes = new Map<string, SyncedPane>();
/** The side being worked in; the other one follows it, so the two never chase each other. */
let leader: string | null = null;

export function setSyncLeader(tabId: string) {
  leader = tabId;
}

export function registerSyncedPane(tabId: string, pane: SyncedPane) {
  panes.set(tabId, pane);
  return () => {
    if (panes.get(tabId) === pane) panes.delete(tabId);
  };
}

/** After `tabId` moved: the leader shows the follower the same spot, a follower catches up. */
export function syncPanes(tabId: string) {
  // A leader whose side has gone (closed or replaced) hands over to whoever moved.
  const from = leader && panes.has(leader) ? leader : tabId;
  const centre = from ? panes.get(from)?.getCentre() : null;
  if (!centre) return;
  for (const [id, pane] of panes) if (id !== from) pane.setCentre(centre);
}

// Run: node app/utils/splitView.test.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const root = fileURLToPath(new URL("../../", import.meta.url));
const jiti = createJiti(import.meta.url, { alias: { "@/": root }, jsx: true });
const { appReducer } = await jiti.import("../context/AppContext.tsx");
const { initialTabsState } = await jiti.import("../types/index.ts");

const load = (state, fileName, fileType = "pdf") =>
  appReducer(state, { type: "LOAD_FILE", bytes: new Uint8Array([1]), fileName, fileType, mimeType: "" });

let state = load(load(load(initialTabsState, "a.pdf"), "b.pdf"), "c.png", "image");
const [a, b, c] = state.tabs.map((tab) => tab.id);
const tab = (id) => state.tabs.find((t) => t.id === id);
state = appReducer(state, { type: "SWITCH_TAB", tabId: a });

// Opening b on the right keeps a on the left and focuses b.
state = appReducer(state, { type: "OPEN_SPLIT", tabId: b, side: "right" });
assert.deepEqual(state.splitTabIds, [a, b]);
assert.equal(state.activeTabId, b);

// An action routed to the unfocused side edits that tab only, and leaves focus and dirty flags alone.
state = appReducer(state, { type: "FOR_TAB", tabId: a, action: { type: "SET_ZOOM", zoom: 2 } });
assert.equal(tab(a).zoom, 2);
assert.equal(tab(b).zoom, 1);
assert.equal(state.activeTabId, b);
state = appReducer(state, { type: "FOR_TAB", tabId: a, action: { type: "SET_PAGE_INFO", tabId: a, pageCount: 1, pageLabels: null } });
assert.equal(tab(a).dirty, false);

// A routed edit marks only its own tab unsaved.
state = appReducer(state, {
  type: "FOR_TAB",
  tabId: a,
  action: { type: "ADD_MEASUREMENT", measurement: { id: "m1", start: { x: 0, y: 0 }, end: { x: 1, y: 1 } } },
});
assert.equal(tab(a).dirty, true);
assert.equal(tab(b).dirty, false);

// An image on the unfocused side doesn't knock the Erase tool out of hand.
state = appReducer(state, { type: "SET_TOOL", tool: "erase" });
state = appReducer(state, { type: "OPEN_SPLIT", tabId: c, side: "left" });
assert.deepEqual(state.splitTabIds, [c, b]);
assert.equal(state.tool, "select", "focusing the image drops Erase");
state = appReducer(state, { type: "SWITCH_TAB", tabId: b });
state = appReducer(state, { type: "SET_TOOL", tool: "erase" });
state = appReducer(state, { type: "FOR_TAB", tabId: c, action: { type: "SET_ZOOM", zoom: 3 } });
assert.equal(state.tool, "erase");

// Picking a tab from the bar replaces the focused side; the other side stays.
state = appReducer(state, { type: "SWITCH_TAB", tabId: a });
assert.deepEqual(state.splitTabIds, [c, a]);

// Dropping a side's tab on the other side swaps them; the two sides never show the same tab.
state = appReducer(state, { type: "OPEN_SPLIT", tabId: a, side: "left" });
assert.deepEqual(state.splitTabIds, [a, c]);

// Leaving a side drops its half-placed line.
state = appReducer(state, { type: "SET_PENDING_POINT", point: { x: 1, y: 1 } });
state = appReducer(state, { type: "SWITCH_TAB", tabId: c });
assert.equal(tab(a).pendingPoint, null);

// Sync matches zoom when turned on and keeps it matched.
state = appReducer(state, { type: "SET_SPLIT_SYNC", sync: true });
assert.equal(tab(a).zoom, tab(c).zoom);
state = appReducer(state, { type: "SET_ZOOM", zoom: 1.5 });
assert.equal(tab(a).zoom, 1.5);
assert.equal(tab(c).zoom, 1.5);

// Closing a side's tab ends split view and shows the other side.
state = appReducer(state, { type: "CLOSE_TAB", tabId: c });
assert.equal(state.splitTabIds, null);
assert.equal(state.activeTabId, a);

// A PDF side still waiting for its "which pages" question takes focus, where the question is asked.
let pdfs = load(load(initialTabsState, "p.pdf"), "q.pdf");
const [p, q] = pdfs.tabs.map((t) => t.id);
pdfs = appReducer(pdfs, { type: "SET_PAGE_INFO", tabId: q, pageCount: 1, pageLabels: null });
pdfs = appReducer(pdfs, { type: "OPEN_SPLIT", tabId: q, side: "right" });
assert.equal(pdfs.activeTabId, q);
pdfs = appReducer(pdfs, { type: "FOR_TAB", tabId: p, action: { type: "SET_PAGE_INFO", tabId: p, pageCount: 2, pageLabels: null } });
assert.equal(pdfs.activeTabId, p);

// With one tab there's nothing to split with.
let single = load(initialTabsState, "only.pdf");
single = appReducer(single, { type: "OPEN_SPLIT", tabId: single.activeTabId, side: "right" });
assert.equal(single.splitTabIds, null);

console.log("splitView tests passed");

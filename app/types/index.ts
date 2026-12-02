import type { DocumentViewport } from "@/app/utils/documentViewport";
import { DEFAULT_SETTINGS, type AppSettings, type ColorTool } from "@/app/utils/settings";

export type ToolMode =
  | "calibrate"
  | "measure"
  | "rectangle"
  | "select"
  | "pan"
  | "note"
  | "area"
  | "polyline"
  | "count"
  | "cloud"
  | "draw"
  | "callout"
  | "text"
  | "snapshot"
  | "shape"
  | "highlight"
  | "erase";

export type Unit = "ft" | "in" | "m" | "mm";

export type DocumentType = "pdf" | "image";

export type DocumentRotation = 0 | 90 | 180 | 270;

export interface Point2D {
  x: number;
  y: number;
}

/** Fields every markup kind shares. */
interface MarkupFlags {
  /** Can't be moved, resized or rotated until unlocked (it can still be edited and deleted). */
  locked?: boolean;
  /** Zero-based page of the PDF it is on. Absent: page 1. */
  page?: number;
  /** Outline drawn as a dashed line (plain lines, rects, ellipses, areas, polygons, drawings). */
  dashed?: boolean;
}

/**
 * A named collection in the Markups panel. It only lists markups: one markup can be
 * in several groups, and grouping never changes what is drawn or selected on the canvas.
 */
export interface MarkupGroup {
  id: string;
  name: string;
  memberIds: string[];
  /** The group this one sits inside; top level when absent (or its parent is gone). */
  parentId?: string;
}

export interface Measurement extends MarkupFlags {
  id: string;
  start: Point2D;
  end: Point2D;
  isCalibration?: boolean;
  color?: string;
  /** User-given name shown in the Markups list (e.g. "Kitchen"). */
  label?: string;
  /** Drawn as a plain markup line: no dimension label or arrowheads. */
  plain?: boolean;
  /** Plain lines only: a short perpendicular tick marks the line's centre. */
  midpointTick?: boolean;
  /** Plain lines only: an arrowhead at `end` (Shapes tool arrow). */
  arrow?: boolean;
}

export interface RectMeasurement extends MarkupFlags {
  id: string;
  topLeft: Point2D;
  bottomRight: Point2D;
  color?: string;
  label?: string;
  /** Drawn as a plain markup box: no dimension labels. */
  plain?: boolean;
  /** Degrees clockwise on screen, about the rectangle's centre. */
  rotation?: number;
  /** Drawn as the ellipse inside the box (Shapes tool); always plain. */
  ellipse?: boolean;
}

export interface NoteAnnotation extends MarkupFlags {
  id: string;
  position: Point2D;
  text: string;
  /** Degrees clockwise on screen, about `position` (the card's top-left). */
  rotation?: number;
  /** Card width in screen px; text wraps to it. Unset: sized to the text. */
  width?: number;
  color?: string;
  label?: string;
}

type ShapeKind = "area" | "polyline" | "count" | "cloud" | "draw" | "callout" | "text" | "image";

/** Generic multi-point markup: area polygon, measured run, count group, revision cloud, freehand drawing or callout. */
export interface ShapeAnnotation extends MarkupFlags {
  id: string;
  kind: ShapeKind;
  /** area: vertices · polyline: run vertices · count: markers · cloud: two corners · draw: stroke points · callout: [arrow tip, text anchor, ...more arrow tips] */
  points: Point2D[];
  /** Callout and free text. */
  text?: string;
  /** Callout only: card width in screen px; text wraps to it. Unset: sized to the text. */
  width?: number;
  /** Text only: font size in doc units (points on a PDF); points = [screen-aligned top-left]. */
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  /**
   * Degrees clockwise on screen. Text turns about its anchor; areas and clouds have
   * their points turned already and keep this only as their resize frame.
   */
  rotation?: number;
  color?: string;
  label?: string;
  /** Count only: number of the first marker (defaults to 1). */
  startAt?: number;
  /** Draw only: line thickness in screen px (defaults to 2). */
  strokeWidth?: number;
  /** Draw only: a see-through highlighter stroke. */
  highlight?: boolean;
  /** Area only: a plain polygon (Shapes tool), with no measurements or fill. */
  plain?: boolean;
  /**
   * Draw only: indexes in `points` where a new piece starts, left by the eraser
   * cutting a stroke in two. The pieces stay one markup.
   */
  breaks?: number[];
  /** Image (snapshot) only: PNG data URL; points are its TL, TR, BR, BL corners. */
  image?: string;
}

export type CloudMode = "rect" | "freehand";
/** Line and Rect tools: dimensioned measurement or plain markup. */
export type DrawMode = "measure" | "plain";
/** Area tool: draw a new area, or cut an opening out of an existing one. */
export type AreaMode = "add" | "cut";
/** Shapes tool: what it draws. */
export type ShapeMode = "ellipse" | "arrow" | "polygon";
/** Erase tool: how the area to erase is picked. */
export type EraseMode = "rect" | "polygon" | "lasso";

export interface Scale {
  unitsPerPdfPoint: number;
  calibrationUnit: Unit;
}

interface PendingCalibrationLine {
  start: Point2D;
  end: Point2D;
}

export interface PendingMarquee {
  start: Point2D;
  current: Point2D;
}

interface EditingDimension {
  target: "line" | "rectangle";
  id: string;
  field: "length" | "width" | "height";
}

export interface UndoSnapshot {
  measurements: Measurement[];
  rectangles: RectMeasurement[];
  notes: NoteAnnotation[];
  shapes: ShapeAnnotation[];
  groups: MarkupGroup[];
  scales: Record<number, Scale>;
  selectedIds: string[];
  /** The page this change was made on: undo and redo go back to it. */
  page: number;
  /** The file as it was: the Erase tool changes the PDF itself. */
  fileBytes: Uint8Array | null;
}

/** Per-document state stored in a tab. */
export interface DocumentTab {
  id: string;
  fileBytes: Uint8Array | null;
  fileName: string | null;
  fileType: DocumentType | null;
  fileMimeType: string | null;
  /** Zero-based page on screen. */
  page: number;
  /** Pages in the file (1 for images, and until a PDF has loaded). */
  pageCount: number;
  /** The file's own page labels ("A-101"), when it has them. Read from the file, never saved. */
  pageLabels: string[] | null;
  /** Pages this tab shows, in document order. Null: a multi-page PDF hasn't been asked yet. */
  sheets: number[] | null;
  pagesDialogOpen: boolean;
  /** Calibration per page; a page without an entry isn't calibrated. */
  scales: Record<number, Scale>;
  /** Markups of every page. The merged view (useAppState) holds only the current page's. */
  measurements: Measurement[];
  rectangles: RectMeasurement[];
  notes: NoteAnnotation[];
  shapes: ShapeAnnotation[];
  groups: MarkupGroup[];
  /** Area polygon, run or count group still receiving clicks. */
  drawingShapeId: string | null;
  /** The area that the area being drawn gets cut out of when it finishes. */
  cutoutTargetId: string | null;
  selectedIds: string[];
  /** Align mode, with the selected item the others line up to, if one was picked. */
  aligning: { anchorId: string | null } | null;
  pendingPoint: Point2D | null;
  pendingMarquee: PendingMarquee | null;
  editingDimension: EditingDimension | null;
  editingNoteId: string | null;
  zoom: number;
  /** View rotation per page; a page without an entry hasn't been oriented yet. */
  rotations: Record<number, DocumentRotation>;
  calibrateDialogOpen: boolean;
  pendingCalibrationLine: PendingCalibrationLine | null;
  history: UndoSnapshot[];
  /** Undone states, newest last; cleared by any new edit. */
  future: UndoSnapshot[];
  documentViewport: DocumentViewport | null;
  /** Annotations or scale changed since the tab was opened or last saved. */
  dirty: boolean;
  /** Pick 0° or 270° from the page aspect once the document loads. */
  autoOrientPending: boolean;
  /** File Ctrl+S writes to (File System Access API): a .mkup project, or the PDF itself. */
  projectHandle: FileSystemFileHandle | null;
  /** Opened from a v1 project with a rotated image; shift coords once size is known. */
  legacyRotationFixPending: boolean;
  /** Last colour used per tool in this document; falls back to settings.toolColors. */
  toolColors: Partial<Record<ColorTool, string>>;
}

/** Internal reducer state. */
export interface TabsState {
  tool: ToolMode;
  displayUnit: Unit;
  tabs: DocumentTab[];
  activeTabId: string | null;
  /** Magnifier loupe enabled for the measure tool (calibrate always shows it). */
  loupeEnabled: boolean;
  /** Minimap manually hidden by the user. */
  minimapHidden: boolean;
  /** Ask before closing a tab that has unsaved changes. */
  confirmCloseUnsaved: boolean;
  /** Tab awaiting the "unsaved changes" confirmation. */
  pendingCloseTabId: string | null;
  /** Snap drawn lines to horizontal/vertical when close. */
  snapLines: boolean;
  /** Open portrait pages rotated to 270°. */
  autoOrientPortrait: boolean;
  /** Cloud tool: drag a rectangle or draw a freehand outline. */
  cloudMode: CloudMode;
  /** Draw tool is rubbing out strokes instead of drawing; off whenever a tool is picked. */
  drawEraser: boolean;
  /** First marker number for new count groups; resets to 1 when the Count tool is picked. */
  countStart: number;
  lineMode: DrawMode;
  rectMode: DrawMode;
  areaMode: AreaMode;
  shapeMode: ShapeMode;
  eraseMode: EraseMode;
  settings: AppSettings;
  /** Split view: the tabs shown left and right; the active tab is always one of them. */
  splitTabIds: [string, string] | null;
  /** Split view's two sides zoom and scroll together. */
  splitSync: boolean;
}

/** Merged view of the active tab plus global settings (returned by useAppState). */
export type AppState = Omit<DocumentTab, "id"> & {
  /** The current page's calibration. */
  scale: Scale | null;
  /** The current page's view rotation. */
  rotation: DocumentRotation;
  tool: ToolMode;
  displayUnit: Unit;
  tabs: DocumentTab[];
  activeTabId: string | null;
  loupeEnabled: boolean;
  minimapHidden: boolean;
  confirmCloseUnsaved: boolean;
  pendingCloseTabId: string | null;
  snapLines: boolean;
  autoOrientPortrait: boolean;
  cloudMode: CloudMode;
  drawEraser: boolean;
  countStart: number;
  lineMode: DrawMode;
  rectMode: DrawMode;
  areaMode: AreaMode;
  shapeMode: ShapeMode;
  eraseMode: EraseMode;
  settings: AppSettings;
  splitTabIds: [string, string] | null;
  splitSync: boolean;
  /** This view's side has focus: the toolbar, keys and Markups panel act on it. Always true unsplit. */
  paneFocused: boolean;
};

export type AppAction =
  | { type: "SET_TOOL"; tool: ToolMode }
  | { type: "SET_DISPLAY_UNIT"; unit: Unit }
  | {
      type: "LOAD_FILE";
      bytes: Uint8Array;
      fileName: string;
      fileType: DocumentType;
      mimeType: string;
      /** The opened PDF, so Ctrl+S can save the markups into it. */
      handle?: FileSystemFileHandle | null;
    }
  | {
      type: "LOAD_PROJECT";
      bytes: Uint8Array;
      fileName: string;
      fileType: DocumentType;
      mimeType: string;
      scales: Record<number, Scale>;
      rotations: Record<number, DocumentRotation>;
      page: number;
      sheets: number[] | null;
      measurements: Measurement[];
      rectangles: RectMeasurement[];
      notes: NoteAnnotation[];
      shapes: ShapeAnnotation[];
      /** Absent in files saved before Markups-panel groups. */
      groups?: MarkupGroup[];
      displayUnit: Unit;
      zoom: number;
      handle?: FileSystemFileHandle | null;
      legacyRotatedImage?: boolean;
      toolColors?: Partial<Record<ColorTool, string>>;
    }
  | { type: "SWITCH_TAB"; tabId: string }
  /** Runs `action` on `tabId` as if it were the active tab (split view's unfocused side). */
  | { type: "FOR_TAB"; tabId: string; action: AppAction }
  | { type: "OPEN_SPLIT"; tabId: string; side: "left" | "right" }
  | { type: "CLOSE_SPLIT" }
  | { type: "SET_SPLIT_SYNC"; sync: boolean }
  | { type: "SET_TAB_TOOL_COLOR"; tool: ColorTool; color: string }
  | { type: "MOVE_TAB"; tabId: string; toIndex: number }
  | { type: "CLOSE_TAB"; tabId: string }
  | { type: "REQUEST_CLOSE_TAB"; tabId: string }
  | { type: "CANCEL_CLOSE_TAB" }
  | {
      type: "MARK_TAB_SAVED";
      tabId: string;
      /** What was written; edits made while saving keep the tab dirty. */
      saved: Pick<DocumentTab, "measurements" | "rectangles" | "notes" | "shapes" | "groups" | "scales" | "sheets" | "fileBytes">;
    }
  /** Show another of this tab's sheets. */
  | { type: "SET_PAGE"; page: number }
  /** What the loaded PDF says about itself. */
  | { type: "SET_PAGE_INFO"; tabId: string; pageCount: number; pageLabels: string[] | null }
  /** Choose the pages this tab shows; `initial` is the answer to the import question, not an edit. */
  | { type: "SET_SHEETS"; tabId: string; sheets: number[]; initial?: boolean }
  | { type: "SET_PAGES_DIALOG"; open: boolean }
  /** Use the current sheet's scale on every shown sheet that has none. */
  | { type: "APPLY_SCALE_TO_UNCALIBRATED" }
  /** Give the current sheet the scale of another sheet. */
  | { type: "COPY_SCALE_FROM_SHEET"; page: number }
  | { type: "SET_CONFIRM_CLOSE_UNSAVED"; enabled: boolean }
  | { type: "SET_ZOOM"; zoom: number }
  | { type: "SET_ROTATION"; rotation: DocumentRotation }
  | { type: "SET_PENDING_POINT"; point: Point2D | null }
  | { type: "SET_PENDING_MARQUEE"; marquee: PendingMarquee | null }
  | { type: "ADD_MEASUREMENT"; measurement: Measurement }
  | { type: "UPDATE_MEASUREMENT"; id: string; updates: Partial<Measurement> }
  | { type: "ADD_RECTANGLE"; rectangle: RectMeasurement }
  | { type: "UPDATE_RECTANGLE"; id: string; updates: Partial<RectMeasurement> }
  | { type: "ADD_NOTE"; note: NoteAnnotation }
  | { type: "UPDATE_NOTE"; id: string; updates: Partial<NoteAnnotation> }
  /** `cutoutTargetId`: the shape being drawn becomes a cutout in that area when finished. */
  | { type: "ADD_SHAPE"; shape: ShapeAnnotation; drawing?: boolean; cutoutTargetId?: string }
  | { type: "APPEND_SHAPE_POINT"; id: string; point: Point2D }
  | { type: "FINISH_SHAPE" }
  | { type: "UPDATE_SHAPE"; id: string; updates: Partial<ShapeAnnotation> }
  | { type: "DELETE_SHAPE"; id: string }
  | { type: "SET_SELECTION"; ids: string[] }
  | { type: "SET_ALIGNING"; aligning: { anchorId: string | null } | null }
  | { type: "NUDGE_SELECTED"; dx: number; dy: number; recordUndo: boolean }
  | { type: "DELETE_SELECTED" }
  /** Delete these markups (e.g. from the Markups panel), whatever is selected. */
  | { type: "DELETE_ANNOTATIONS"; ids: string[] }
  | { type: "SET_ANNOTATION_COLOR"; ids: string[]; color: string; recordUndo?: boolean }
  | { type: "SET_ANNOTATION_LABEL"; id: string; label: string }
  /** New "Group N" holding `memberIds`; `groupId` lets the caller rename it straight away. */
  | { type: "CREATE_GROUP"; groupId: string; memberIds: string[] }
  | { type: "RENAME_GROUP"; groupId: string; name: string }
  /** Removes the group only; its markups stay and its subgroups move up a level. */
  | { type: "DELETE_GROUP"; groupId: string }
  /** Put a group inside another (`parentId`), or back at the top level (null). */
  | { type: "NEST_GROUP"; groupId: string; parentId: string | null }
  | { type: "ADD_TO_GROUP"; groupId: string; ids: string[] }
  | { type: "REMOVE_FROM_GROUP"; groupId: string; ids: string[] }
  | { type: "MOVE_TO_GROUP"; fromGroupId: string; toGroupId: string; ids: string[] }
  | { type: "SET_LOCKED"; ids: string[]; locked: boolean }
  | { type: "SET_DASHED"; ids: string[]; dashed: boolean }
  | { type: "SET_CLOUD_MODE"; mode: CloudMode }
  | { type: "SET_DRAW_ERASER"; on: boolean }
  /**
   * Rub out drawings along `centres` (doc points). Each stroke is cut within
   * `radiusPx` plus half its thickness, in screen px at `pxPerDoc` screen px per doc unit.
   */
  | {
      type: "ERASE_DRAWINGS";
      centres: Point2D[];
      radiusPx: number;
      pxPerDoc: number;
      recordUndo: boolean;
    }
  | { type: "SET_LINE_MODE"; mode: DrawMode }
  | { type: "SET_RECT_MODE"; mode: DrawMode }
  | { type: "SET_AREA_MODE"; mode: AreaMode }
  | { type: "SET_SHAPE_MODE"; mode: ShapeMode }
  | { type: "SET_ERASE_MODE"; mode: EraseMode }
  /** The Erase tool rewrote the PDF; only applied if the tab still has the `from` bytes. */
  | { type: "ERASE_CONTENT"; tabId: string; from: Uint8Array; bytes: Uint8Array; page: number }
  | { type: "UPDATE_SETTINGS"; patch: Partial<AppSettings> }
  | { type: "SET_TOOL_COLOR"; tool: ColorTool; color: string }
  | { type: "SET_HOTKEY"; tool: ToolMode; key: string }
  | { type: "RESET_SETTINGS" }
  | { type: "SET_COUNT_START"; start: number }
  | { type: "SET_EDITING_DIMENSION"; editing: EditingDimension | null }
  | { type: "CLEAR_EDITING_DIMENSION" }
  | { type: "SET_EDITING_NOTE"; id: string | null }
  /**
   * `allSheets`: every shown sheet gets this scale, replacing any it had.
   * `calibrationMeasurement`: the line it was set from; absent for a standard scale picked from the menu.
   */
  | { type: "SET_SCALE"; scale: Scale; calibrationMeasurement?: Measurement; allSheets?: boolean }
  | { type: "OPEN_CALIBRATE_DIALOG"; line: PendingCalibrationLine }
  | { type: "CLOSE_CALIBRATE_DIALOG" }
  | { type: "RECORD_UNDO" }
  | { type: "UNDO" }
  | { type: "REDO" }
  | { type: "SET_DOCUMENT_VIEWPORT"; viewport: DocumentViewport | null }
  | { type: "TOGGLE_LOUPE" }
  | { type: "SET_MINIMAP_HIDDEN"; hidden: boolean }
  | { type: "SET_SNAP_LINES"; enabled: boolean }
  | { type: "SET_AUTO_ORIENT_PORTRAIT"; enabled: boolean }
  | { type: "APPLY_AUTO_ORIENT"; tabId: string; rotation: DocumentRotation; zoom?: number }
  /** Link the file the tab now saves to; `fileName` renames the tab's document too. */
  | { type: "SET_PROJECT_HANDLE"; tabId: string; handle: FileSystemFileHandle | null; fileName?: string }
  | { type: "FIX_LEGACY_ROTATION"; tabId: string; width: number; height: number }
  | {
      type: "PASTE_ANNOTATIONS";
      measurements: Measurement[];
      rectangles: RectMeasurement[];
      notes: NoteAnnotation[];
      shapes: ShapeAnnotation[];
    };

export const initialTabsState: TabsState = {
  tool: "calibrate",
  displayUnit: "ft",
  tabs: [],
  activeTabId: null,
  loupeEnabled: false,
  minimapHidden: false,
  confirmCloseUnsaved: true,
  pendingCloseTabId: null,
  snapLines: true,
  autoOrientPortrait: true,
  cloudMode: "rect",
  drawEraser: false,
  countStart: 1,
  lineMode: "measure",
  rectMode: "measure",
  areaMode: "add",
  shapeMode: "ellipse",
  eraseMode: "rect",
  settings: DEFAULT_SETTINGS,
  splitTabIds: null,
  splitSync: false,
};

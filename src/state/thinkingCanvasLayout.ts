import type { ThinkingCanvasMode } from "./workspacePrefs";

export const CANVAS_BAR_HEIGHT = 37;
export const CANVAS_MIN_HEIGHT = 240;
export const CANVAS_DEFAULT_HEIGHT = 285;
export const CANVAS_EXPANDED_DEFAULT_HEIGHT = 420;
export const CANVAS_MAX_PADDING = 180;
export const CANVAS_KEYBOARD_STEP = 32;

export function clampCanvasHeight(value: number, viewportHeight: number): number {
  const safeViewport = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 900;
  const maxHeight = Math.max(CANVAS_MIN_HEIGHT, safeViewport - CANVAS_MAX_PADDING);
  return Math.min(Math.max(Math.round(value), CANVAS_MIN_HEIGHT), maxHeight);
}

export function defaultCanvasHeight(mode: ThinkingCanvasMode, viewportHeight: number): number {
  return clampCanvasHeight(mode === "expanded" ? CANVAS_EXPANDED_DEFAULT_HEIGHT : CANVAS_DEFAULT_HEIGHT, viewportHeight);
}

export function resizeCanvasHeight(currentHeight: number, delta: number, viewportHeight: number): number {
  return clampCanvasHeight(currentHeight + delta, viewportHeight);
}

export function normalizeCanvasMode(open: boolean, mode?: ThinkingCanvasMode): ThinkingCanvasMode {
  if (!open) return "docked";
  return mode || "docked";
}

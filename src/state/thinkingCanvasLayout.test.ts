import { describe, expect, it } from "vitest";
import { CANVAS_DEFAULT_HEIGHT, CANVAS_EXPANDED_DEFAULT_HEIGHT, CANVAS_MIN_HEIGHT, clampCanvasHeight, defaultCanvasHeight, normalizeCanvasMode, resizeCanvasHeight } from "./thinkingCanvasLayout";

describe("thinkingCanvasLayout", () => {
  it("clamps the canvas height within viewport limits", () => {
    expect(clampCanvasHeight(120, 900)).toBe(CANVAS_MIN_HEIGHT);
    expect(clampCanvasHeight(1200, 700)).toBe(520);
    expect(clampCanvasHeight(320, 900)).toBe(320);
  });

  it("uses different defaults for docked and expanded modes", () => {
    expect(defaultCanvasHeight("docked", 900)).toBe(CANVAS_DEFAULT_HEIGHT);
    expect(defaultCanvasHeight("expanded", 900)).toBe(CANVAS_EXPANDED_DEFAULT_HEIGHT);
  });

  it("resizes relative to the current height while preserving bounds", () => {
    expect(resizeCanvasHeight(320, 64, 900)).toBe(384);
    expect(resizeCanvasHeight(260, -80, 900)).toBe(CANVAS_MIN_HEIGHT);
  });

  it("normalizes closed state back to docked mode", () => {
    expect(normalizeCanvasMode(false, "fullscreen")).toBe("docked");
    expect(normalizeCanvasMode(true, "fullscreen")).toBe("fullscreen");
    expect(normalizeCanvasMode(true)).toBe("docked");
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import { clearWorkspacePrefs, readWorkspacePrefs, writeSelectedDocument, writeWorkspacePrefs, readSelectedDocument } from "./workspacePrefs";

const storage = new Map<string, string>();
const localStorageMock = {
  clear() { storage.clear(); },
  getItem(key: string) { return storage.has(key) ? storage.get(key)! : null; },
  removeItem(key: string) { storage.delete(key); },
  setItem(key: string, value: string) { storage.set(key, value); },
};

describe("workspacePrefs", () => {
  beforeEach(() => {
    Object.assign(globalThis, { localStorage: localStorageMock });
    localStorageMock.clear();
  });

  it("persists folder workspace preferences", () => {
    writeWorkspacePrefs({ mode: "folder", folderLabel: "Demo_Study", folderPath: "/Users/test/Documents/TrendCanvas_Projects/Demo_Study" });
    expect(readWorkspacePrefs()).toEqual({ mode: "folder", folderLabel: "Demo_Study", folderPath: "/Users/test/Documents/TrendCanvas_Projects/Demo_Study" });
    clearWorkspacePrefs();
    expect(readWorkspacePrefs()).toBeNull();
  });

  it("persists the last selected transcript for a project", () => {
    writeSelectedDocument("study-1", "P01.md");
    expect(readSelectedDocument("study-1")).toBe("P01.md");
  });
});

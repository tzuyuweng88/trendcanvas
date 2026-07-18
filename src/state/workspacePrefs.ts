export type WorkspaceMode = "browser" | "folder";
export type ThinkingCanvasTab = "theory" | "compare" | "export";
export type ThinkingCanvasMode = "docked" | "expanded" | "fullscreen";

export type ThinkingCanvasPrefs = {
  open?: boolean;
  mode?: ThinkingCanvasMode;
  height?: number;
  tab?: ThinkingCanvasTab;
};

type WorkspacePrefs = {
  mode: WorkspaceMode;
  folderLabel?: string;
  folderPath?: string;
  thinkingCanvas?: ThinkingCanvasPrefs;
};

const WORKSPACE_KEY = "trendcanvas.workspace.v1";
const SELECTED_DOCUMENT_PREFIX = "trendcanvas.selected-document.";

export function readWorkspacePrefs(): WorkspacePrefs | null {
  try {
    const value = localStorage.getItem(WORKSPACE_KEY);
    return value ? JSON.parse(value) as WorkspacePrefs : null;
  } catch {
    return null;
  }
}

export function writeWorkspacePrefs(prefs: WorkspacePrefs): void {
  localStorage.setItem(WORKSPACE_KEY, JSON.stringify(prefs));
}

export function updateWorkspacePrefs(update: Partial<WorkspacePrefs>): void {
  const current = readWorkspacePrefs();
  writeWorkspacePrefs({
    mode: update.mode ?? current?.mode ?? "browser",
    folderLabel: update.folderLabel ?? current?.folderLabel,
    folderPath: update.folderPath ?? current?.folderPath,
    thinkingCanvas: update.thinkingCanvas ?? current?.thinkingCanvas,
  });
}

export function clearWorkspacePrefs(): void {
  localStorage.removeItem(WORKSPACE_KEY);
}

export function readSelectedDocument(projectId: string): string {
  return localStorage.getItem(`${SELECTED_DOCUMENT_PREFIX}${projectId}`) || "";
}

export function writeSelectedDocument(projectId: string, documentId: string): void {
  localStorage.setItem(`${SELECTED_DOCUMENT_PREFIX}${projectId}`, documentId);
}

export function readThinkingCanvasPrefs(): ThinkingCanvasPrefs | null {
  return readWorkspacePrefs()?.thinkingCanvas || null;
}

export function writeThinkingCanvasPrefs(prefs: ThinkingCanvasPrefs): void {
  updateWorkspacePrefs({ thinkingCanvas: prefs });
}

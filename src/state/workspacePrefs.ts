export type WorkspaceMode = "browser" | "folder";

type WorkspacePrefs = {
  mode: WorkspaceMode;
  folderLabel?: string;
  folderPath?: string;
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

export function clearWorkspacePrefs(): void {
  localStorage.removeItem(WORKSPACE_KEY);
}

export function readSelectedDocument(projectId: string): string {
  return localStorage.getItem(`${SELECTED_DOCUMENT_PREFIX}${projectId}`) || "";
}

export function writeSelectedDocument(projectId: string, documentId: string): void {
  localStorage.setItem(`${SELECTED_DOCUMENT_PREFIX}${projectId}`, documentId);
}

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { BrowserProjectRepository } from "../repositories/browserRepository";
import { FolderProjectRepository } from "../repositories/folderRepository";
import type { FolderReconnectState, FolderSelectionSummary, ProjectRepository } from "../repositories/projectRepository";
import type { Project, SaveState } from "../types";
import { readSavedFolderHandle, writeSavedFolderHandle } from "./folderHandleStore";
import { readWorkspacePrefs, updateWorkspacePrefs } from "./workspacePrefs";

type PendingFolderSelection = FolderSelectionSummary & {
  handle: FileSystemDirectoryHandle;
};

type Session = {
  project: Project | null;
  repository: ProjectRepository | null;
  saveState: SaveState;
  error: string;
  reconnectFolder: FolderReconnectState | null;
  restoringFolder: boolean;
  pendingFolderSelection: PendingFolderSelection | null;
  folderPathHint: string;
  setFolderPathHint: (value: string) => void;
  lastSavedAt: string;
  updateProject: (update: (project: Project) => Project) => void;
  openFolder: (pathHint?: string) => Promise<void>;
  confirmPendingFolderSelection: () => Promise<void>;
  cancelPendingFolderSelection: () => void;
  useBrowserProject: () => Promise<void>;
  restoreProject: (project: Project) => void;
};

const SessionContext = createContext<Session | null>(null);

export function ProjectSessionProvider({ children }: { children: ReactNode }) {
  const initialPrefs = readWorkspacePrefs();
  const [repository, setRepository] = useState<ProjectRepository | null>(() => initialPrefs?.mode === "browser" ? new BrowserProjectRepository() : null);
  const [project, setProject] = useState<Project | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [error, setError] = useState("");
  const [reconnectFolder, setReconnectFolder] = useState<FolderReconnectState | null>(null);
  const [restoringFolder, setRestoringFolder] = useState(initialPrefs?.mode === "folder");
  const [pendingFolderSelection, setPendingFolderSelection] = useState<PendingFolderSelection | null>(null);
  const [folderPathHint, setFolderPathHint] = useState(initialPrefs?.folderPath || "");
  const [lastSavedAt, setLastSavedAt] = useState("");
  const loaded = useRef(false);

  useEffect(() => {
    if (initialPrefs?.mode !== "folder") return;
    let cancelled = false;
    async function restoreFolderHandle() {
      const fallback = { label: initialPrefs?.folderLabel, path: initialPrefs?.folderPath };
      const handle = await readSavedFolderHandle();
      if (cancelled) return;
      if (handle && await FolderProjectRepository.hasReadWritePermission(handle)) {
        loaded.current = false;
        setRepository(FolderProjectRepository.fromHandle(handle));
        setReconnectFolder(null);
        setFolderPathHint(initialPrefs?.folderPath || handle.name);
      } else {
        setReconnectFolder(fallback);
      }
      setRestoringFolder(false);
    }
    void restoreFolderHandle();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!repository) return;
    repository.open().then((next) => { setProject(next); loaded.current = true; }).catch((reason) => setError(reason instanceof Error ? reason.message : "Could not open project."));
  }, [repository]);

  useEffect(() => {
    if (!project || !loaded.current || !repository) return;
    setSaveState("unsaved");
    const timer = window.setTimeout(async () => {
      setSaveState("saving");
      try { await repository.save(project); setSaveState("saved"); setError(""); }
      catch (reason) { setSaveState("error"); setError(reason instanceof Error ? reason.message : "Could not save project."); return; }
      setLastSavedAt(new Date().toISOString());
    }, 450);
    return () => window.clearTimeout(timer);
  }, [project, repository]);

  const updateProject = useCallback((update: (current: Project) => Project) => {
    setProject((current) => current ? update(current) : current);
  }, []);

  async function openFolder(pathHint?: string) {
    const hintedPath = (pathHint ?? folderPathHint).trim();
    const handle = await FolderProjectRepository.chooseHandle();
    const nextPath = deriveFolderPath(hintedPath, handle.name);
    const summary = await FolderProjectRepository.inspect(handle, nextPath);
    setError("");
    setPendingFolderSelection({ ...summary, handle });
    setFolderPathHint(nextPath);
  }

  async function confirmPendingFolderSelection() {
    if (!pendingFolderSelection) return;
    loaded.current = false;
    setReconnectFolder(null);
    setRestoringFolder(false);
    setProject(null);
    setError("");
    const nextRepository = FolderProjectRepository.fromHandle(pendingFolderSelection.handle);
    setRepository(nextRepository);
    void writeSavedFolderHandle(pendingFolderSelection.handle);
    updateWorkspacePrefs({
      mode: "folder",
      folderLabel: pendingFolderSelection.label,
      folderPath: pendingFolderSelection.displayPath || folderPathHint,
    });
    setPendingFolderSelection(null);
  }

  function cancelPendingFolderSelection() {
    setPendingFolderSelection(null);
  }

  async function useBrowserProject() {
    loaded.current = false;
    setReconnectFolder(null);
    setRestoringFolder(false);
    setPendingFolderSelection(null);
    setProject(null);
    setError("");
    setRepository(new BrowserProjectRepository());
    updateWorkspacePrefs({ mode: "browser", folderLabel: reconnectFolder?.label, folderPath: folderPathHint });
  }

  return <SessionContext.Provider value={{ project, repository, saveState, error, reconnectFolder, restoringFolder, pendingFolderSelection, folderPathHint, setFolderPathHint, lastSavedAt, updateProject, openFolder, confirmPendingFolderSelection, cancelPendingFolderSelection, useBrowserProject, restoreProject: setProject }}>{children}</SessionContext.Provider>;
}

export function useProjectSession(): Session {
  const value = useContext(SessionContext);
  if (!value) throw new Error("ProjectSessionProvider is missing.");
  return value;
}

function deriveFolderPath(pathHint: string, folderName: string): string {
  if (!pathHint) return folderName;
  const normalized = pathHint.replace(/\/+$/, "");
  if (!normalized) return folderName;
  const parts = normalized.split("/");
  const lastPart = parts[parts.length - 1];
  if (lastPart === folderName) return normalized;
  return `${normalized}/${folderName}`;
}

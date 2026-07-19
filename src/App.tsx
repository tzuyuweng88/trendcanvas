import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, CircleCheckBig, CloudOff, Download, FolderOpen, HelpCircle, Maximize2, Minimize2, PanelsTopLeft, Settings2, ShieldCheck, Upload } from "lucide-react";
import { DocumentWorkspace } from "./components/Sidebar";
import { TranscriptWorkspace } from "./components/TranscriptReader";
import { ResearchNotebook, type NotebookTab } from "./components/ObservationPanel";
import { ThinkingCanvas } from "./components/GraphView";
import { ExportPanel } from "./components/ExportPanel";
import { archiveDocument, deleteDocument, renameProject, restoreDocument } from "./domain/commands";
import { hashContent, nowIso, recordBase } from "./domain/project";
import { parseProjectBackup } from "./repositories/projectRepository";
import { ProjectSessionProvider, useProjectSession } from "./state/ProjectSession";
import { CANVAS_BAR_HEIGHT, CANVAS_DEFAULT_HEIGHT, CANVAS_KEYBOARD_STEP, clampCanvasHeight, defaultCanvasHeight, normalizeCanvasMode, resizeCanvasHeight } from "./state/thinkingCanvasLayout";
import { readSelectedDocument, readThinkingCanvasPrefs, writeSelectedDocument, writeThinkingCanvasPrefs, type ThinkingCanvasMode, type ThinkingCanvasTab } from "./state/workspacePrefs";
import type { DocumentRecord, Project } from "./types";

export function App() {
  return <ProjectSessionProvider><Workspace /></ProjectSessionProvider>;
}

function Workspace() {
  const initialCanvasPrefs = useMemo(() => readThinkingCanvasPrefs(), []);
  const {
    project,
    repository,
    saveState,
    error,
    reconnectFolder,
    restoringFolder,
    pendingFolderSelection,
    folderPathHint,
    setFolderPathHint,
    lastSavedAt,
    openFolder,
    confirmPendingFolderSelection,
    cancelPendingFolderSelection,
    useBrowserProject,
    updateProject,
    restoreProject,
  } = useProjectSession();
  const [selectedDocumentId, setSelectedDocumentId] = useState("");
  const [notebookTab, setNotebookTab] = useState<NotebookTab>("observations");
  const [canvasOpen, setCanvasOpen] = useState(initialCanvasPrefs?.open ?? false);
  const [canvasTab, setCanvasTab] = useState<ThinkingCanvasTab>(initialCanvasPrefs?.tab || "theory");
  const [canvasMode, setCanvasMode] = useState<ThinkingCanvasMode>(normalizeCanvasMode(initialCanvasPrefs?.open ?? false, initialCanvasPrefs?.mode));
  const [canvasHeight, setCanvasHeight] = useState(initialCanvasPrefs?.height || CANVAS_DEFAULT_HEIGHT);
  const [focusObservationId, setFocusObservationId] = useState("");
  const [lastBackupProjectUpdatedAt, setLastBackupProjectUpdatedAt] = useState("");
  const [backupMessage, setBackupMessage] = useState("");
  const [utilityOpen, setUtilityOpen] = useState(false);
  const [safetyPanelOpen, setSafetyPanelOpen] = useState(false);
  const [storageCheck, setStorageCheck] = useState<null | { mode: string; path: string; projectJsonExists: boolean; transcripts: number; observations: number; canWrite: boolean; lastSavedAt: string }>(null);
  const restoreRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const resizeStateRef = useRef<null | { pointerId: number; startY: number; startHeight: number }>(null);

  useEffect(() => {
    if (!project) return;
    const stored = readSelectedDocument(project.id);
    if (stored && project.documents.some((item) => item.id === stored)) setSelectedDocumentId(stored);
  }, [project]);

  useEffect(() => {
    if (project && selectedDocumentId) writeSelectedDocument(project.id, selectedDocumentId);
  }, [project, selectedDocumentId]);

  useEffect(() => {
    const viewportHeight = typeof window === "undefined" ? 900 : window.innerHeight;
    setCanvasHeight((current) => clampCanvasHeight(current || defaultCanvasHeight(canvasMode, viewportHeight), viewportHeight));
  }, [canvasMode]);

  useEffect(() => {
    function handleResize() {
      setCanvasHeight((current) => clampCanvasHeight(current, window.innerHeight));
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && canvasOpen && canvasMode === "fullscreen") {
        setCanvasMode("expanded");
      }
    }
    window.addEventListener("resize", handleResize);
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [canvasMode, canvasOpen]);

  useEffect(() => {
    writeThinkingCanvasPrefs({
      open: canvasOpen,
      mode: canvasMode,
      height: canvasHeight,
      tab: canvasTab,
    });
  }, [canvasHeight, canvasMode, canvasOpen, canvasTab]);

  const selectedId = selectedDocumentId && project?.documents.some((item) => item.id === selectedDocumentId) ? selectedDocumentId : project?.documents[0]?.id || "";
  const selectedDocument = project?.documents.find((item) => item.id === selectedId);

  if (restoringFolder) {
    return <main className="app-shell reconnect-shell">
      <section className="reconnect-panel">
        <div className="reconnect-icon"><FolderOpen size={22} /></div>
        <strong>Checking folder access</strong>
        <p>TrendCanvas is checking whether your browser still allows access to your last Folder Mode project.</p>
      </section>
    </main>;
  }

  if (!project && !reconnectFolder && !repository) {
    return <main className="app-shell reconnect-shell">
      <section className="reconnect-panel start-panel">
        <div className="reconnect-icon"><ShieldCheck size={22} /></div>
        <strong>Start Here</strong>
        <p>Choose how you want TrendCanvas to store your research project.</p>
        <div className="start-options">
          <button className="start-option" onClick={() => void useBrowserProject()}>
            <span>Browser Mode</span>
            <small>For testing only. Data is stored inside this browser.</small>
          </button>
          <div className="start-option recommended">
            <span>Folder Mode</span>
            <small>Recommended for real research. Data is saved as files in a folder on your computer.</small>
            <label className="field-label compact">
              <span>Project folder path</span>
              <input value={folderPathHint} onChange={(event) => setFolderPathHint(event.target.value)} placeholder="/Users/you/Documents/TrendCanvas_Projects/My_Study" />
            </label>
            <button className="primary-button" onClick={() => void openFolder(folderPathHint)}>Choose Folder Mode</button>
          </div>
        </div>
      </section>
    </main>;
  }

  if (pendingFolderSelection) {
    const parentFolderWarning = !pendingFolderSelection.hasProjectJson && pendingFolderSelection.hasNestedProjects;
    return <main className="app-shell reconnect-shell">
      <section className="reconnect-panel">
        <div className="reconnect-icon"><FolderOpen size={22} /></div>
        <strong>Project folder selected</strong>
        <div className="reconnect-meta">
          <span>Project folder</span>
          <code>{pendingFolderSelection.displayPath || pendingFolderSelection.label}</code>
        </div>
        <div className="reconnect-meta">
          <span>Project name</span>
          <code>{pendingFolderSelection.label}</code>
        </div>
        {parentFolderWarning ? <div className="folder-warning">
          <strong>Do you want to open an existing project folder or create a new project here?</strong>
          <p>This folder looks like a parent folder because it contains project folders such as {pendingFolderSelection.nestedProjectNames.join(", ")}.</p>
        </div> : <p>TrendCanvas will open this folder as your project and create the expected files when needed.</p>}
        <button className="primary-button" onClick={() => void confirmPendingFolderSelection()}>{parentFolderWarning ? "Create New Project Here" : "Confirm and Open Project"}</button>
        <button className="secondary-button" onClick={() => { cancelPendingFolderSelection(); void openFolder(folderPathHint); }}>{parentFolderWarning ? "Choose Existing Project Folder Instead" : "Switch Project Folder"}</button>
      </section>
    </main>;
  }

  if (reconnectFolder) {
    return <main className="app-shell reconnect-shell">
      <section className="reconnect-panel">
        <div className="reconnect-icon"><AlertTriangle size={22} /></div>
        <strong>Reconnect your Folder Mode project</strong>
        <p>Your data is safe. Browser security just needs you to choose the folder again.</p>
        <div className="reconnect-meta">
          <span>Last project name</span>
          <code>{reconnectFolder.label || "Previously selected project"}</code>
        </div>
        <div className="reconnect-meta">
          <span>Folder path</span>
          <code>{reconnectFolder.path || folderPathHint || "No folder path saved yet"}</code>
        </div>
        <p className="permission-note">Folder permissions are controlled by the browser. Your project files remain in your folder even if reconnect is needed.</p>
        <button className="primary-button" onClick={() => void openFolder(reconnectFolder.path || folderPathHint)}>Reconnect Folder</button>
        <button className="secondary-button" onClick={() => void useBrowserProject()}>Use Browser Mode Instead</button>
      </section>
    </main>;
  }

  if (!project) return <div className="grid min-h-screen place-items-center bg-white text-sm text-neutral-500">Opening your research workspace…</div>;
  const currentProject = project;

  async function importDocuments(files: FileList | null) {
    if (!files?.length) return;
    const documents = await Promise.all(Array.from(files).map(async (file): Promise<DocumentRecord> => {
      const content = await file.text(); const at = nowIso();
      const participant = file.name.match(/\bP\d+/i)?.[0]?.toUpperCase();
      let id = file.name; let suffix = 2;
      while (currentProject.documents.some((item) => item.id === id)) id = `${file.name.replace(/\.(md|txt)$/i, "")}-${suffix++}${file.name.match(/\.(md|txt)$/i)?.[0] || ".md"}`;
      return { ...recordBase(id, at), filename: id, title: file.name.replace(/\.(md|txt)$/i, "").replace(/[-_]/g, " "), kind: "interview", participantId: participant, participantLabel: participant, metadata: {}, content, contentHash: hashContent(content) };
    }));
    updateProject((current) => ({ ...current, documents: [...current.documents, ...documents], updatedAt: nowIso() }));
    setSelectedDocumentId(documents[0].id);
  }

  function downloadBackup() {
    const blob = new Blob([JSON.stringify({ app: "TrendCanvas", exportedAt: new Date().toISOString(), project: currentProject }, null, 2)], { type: "application/json" });
    const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = `${currentProject.name.replace(/\W+/g, "-").toLowerCase()}-backup.json`; link.click(); URL.revokeObjectURL(link.href);
    setLastBackupProjectUpdatedAt(currentProject.updatedAt);
    setBackupMessage("Backup exported successfully.");
    window.setTimeout(() => setBackupMessage(""), 2500);
  }

  function saveLabel() {
    if (saveState === "saved") return lastSavedAt ? `Saved at ${formatSaveTime(lastSavedAt)}` : "Saved";
    if (saveState === "saving") return "Saving…";
    if (saveState === "error") return "Save failed";
    return "Unsaved changes";
  }

  const backupRecommended = currentProject.updatedAt !== lastBackupProjectUpdatedAt;
  const browserMode = repository?.mode === "browser";
  const displayedProjectName = !browserMode && repository?.label ? repository.label : currentProject.name;
  const activeDocuments = currentProject.documents.filter((item) => !item.metadata._archivedAt);

  async function handleDeleteDocument(documentId: string, mode: "keep-observations" | "delete-linked") {
    const document = currentProject.documents.find((item) => item.id === documentId);
    if (!document) return;
    const linkedObservationIds = currentProject.observations.filter((item) => item.documentId === documentId).map((item) => item.id);
    if (repository?.mode === "folder") {
      await repository.deleteRecord("document", document.filename);
      await repository.deleteRecord("annotation", document.filename.replace(/\.(md|txt)$/i, ""));
      if (mode === "delete-linked") {
        await Promise.all(linkedObservationIds.map((id) => repository.deleteRecord("observation", id)));
      }
    }
    updateProject((current) => deleteDocument(current, documentId, mode));
    if (selectedDocumentId === documentId) {
      const next = activeDocuments.find((item) => item.id !== documentId) || currentProject.documents.find((item) => item.id !== documentId);
      setSelectedDocumentId(next?.id || "");
    }
  }

  function handleArchiveDocument(documentId: string) {
    updateProject((current) => archiveDocument(current, documentId));
    if (selectedDocumentId === documentId) {
      const next = activeDocuments.find((item) => item.id !== documentId);
      setSelectedDocumentId(next?.id || "");
    }
  }

  function handleRestoreDocument(documentId: string) {
    updateProject((current) => restoreDocument(current, documentId));
    setSelectedDocumentId(documentId);
  }

  async function runStorageCheck() {
    if (!repository) return;
    setUtilityOpen(false);
    const result = await repository.checkStorage(currentProject);
    setStorageCheck({
      mode: result.mode === "folder" ? "Folder Mode" : "Browser Mode",
      path: result.mode === "folder" ? (folderPathHint || reconnectFolder?.path || repository.label) : "Stored in this browser profile",
      projectJsonExists: result.projectJsonExists,
      transcripts: currentProject.documents.length,
      observations: currentProject.observations.length,
      canWrite: result.canWrite,
      lastSavedAt: lastSavedAt || "Not saved yet in this session",
    });
  }

  function revealObservation(documentId: string, observationId: string) {
    setSelectedDocumentId(documentId);
    setNotebookTab("observations");
    setFocusObservationId(observationId);
  }

  function openCanvas(nextTab?: ThinkingCanvasTab) {
    if (nextTab) setCanvasTab(nextTab);
    setCanvasOpen(true);
    setCanvasMode((current) => normalizeCanvasMode(true, current));
    setCanvasHeight((current) => current || defaultCanvasHeight(canvasMode, window.innerHeight));
  }

  function minimizeCanvas() {
    setCanvasOpen(false);
  }

  function applyCanvasMode(nextMode: ThinkingCanvasMode) {
    setCanvasOpen(true);
    setCanvasMode(nextMode);
    setCanvasHeight((current) => {
      const viewportHeight = window.innerHeight;
      if (nextMode === "expanded" && current < CANVAS_DEFAULT_HEIGHT + 40) return defaultCanvasHeight(nextMode, viewportHeight);
      return clampCanvasHeight(current, viewportHeight);
    });
  }

  function handleResizePointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!canvasOpen || canvasMode === "fullscreen") return;
    resizeStateRef.current = { pointerId: event.pointerId, startY: event.clientY, startHeight: canvasHeight };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleResizePointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const state = resizeStateRef.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const delta = state.startY - event.clientY;
    setCanvasHeight(resizeCanvasHeight(state.startHeight, delta, window.innerHeight));
  }

  function handleResizePointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    if (resizeStateRef.current?.pointerId === event.pointerId) {
      resizeStateRef.current = null;
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleResizeKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (!canvasOpen || canvasMode === "fullscreen") return;
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setCanvasHeight((current) => resizeCanvasHeight(current, CANVAS_KEYBOARD_STEP, window.innerHeight));
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCanvasHeight((current) => resizeCanvasHeight(current, -CANVAS_KEYBOARD_STEP, window.innerHeight));
    }
    if (event.key === "Home") {
      event.preventDefault();
      setCanvasHeight(clampCanvasHeight(240, window.innerHeight));
    }
    if (event.key === "End") {
      event.preventDefault();
      setCanvasHeight(clampCanvasHeight(window.innerHeight, window.innerHeight));
    }
  }

  const canvasGridClass = canvasOpen ? `canvas-open canvas-${canvasMode}` : "";
  const canvasStyle = canvasOpen && canvasMode !== "fullscreen"
    ? { gridTemplateRows: `minmax(0, 1fr) ${CANVAS_BAR_HEIGHT + canvasHeight}px` }
    : undefined;

  return (
    <main className="app-shell">
      <header className="workspace-header">
        <div className="header-project">
          <div className="brand"><span className="brand-mark" /><strong>TrendCanvas</strong></div>
          <button className="project-switcher" onClick={() => void openFolder(folderPathHint)} title="Open a local project folder for real research use"><span>{displayedProjectName}</span><ChevronDown size={14} /></button>
          <span className={`mode-pill ${browserMode ? "browser" : "folder"}`}>{browserMode ? "Browser Mode" : "Folder Mode"}</span>
        </div>
        <div className="header-actions">
          <button className="secondary-button toolbar-button" onClick={() => void openFolder(folderPathHint)} title="Switch to a different project folder"><FolderOpen size={15} />Switch Project Folder</button>
          <button className="secondary-button toolbar-button" onClick={downloadBackup} title="Export complete JSON backup"><Download size={15} />Export Backup</button>
          <span className={`save-state ${saveState} ${backupRecommended ? "backup-recommended" : ""}`}>{saveState === "saved" ? <CheckCircle2 size={13} /> : <CloudOff size={13} />}{backupRecommended && saveState === "saved" ? "Export backup recommended" : saveLabel()}</span>
          <div className="utility-menu-wrap">
            <button className="icon-button" onClick={() => setUtilityOpen((value) => !value)} title="Project utilities"><Settings2 size={17} /></button>
            {utilityOpen ? <div className="utility-menu" role="menu">
              <button onClick={() => { setUtilityOpen(false); importRef.current?.click(); }}><FolderOpen size={14} />Import transcripts</button>
              <button onClick={runStorageCheck}><CircleCheckBig size={14} />Check Project Storage</button>
              <button onClick={() => { setUtilityOpen(false); setSafetyPanelOpen(true); }}><HelpCircle size={14} />Storage safety guide</button>
              <button onClick={() => { setUtilityOpen(false); const next = window.prompt("Project name", currentProject.name); if (next) updateProject((current) => renameProject(current, next)); }}><Settings2 size={14} />Rename project</button>
              <button onClick={() => { setUtilityOpen(false); restoreRef.current?.click(); }}><Upload size={14} />Import project backup</button>
            </div> : null}
          </div>
        </div>
        <input ref={importRef} className="hidden" accept=".md,.txt,text/plain,text/markdown" multiple type="file" onChange={(event) => void importDocuments(event.target.files)} />
        <input ref={restoreRef} className="hidden" accept=".json,application/json" type="file" onChange={(event) => { const file = event.target.files?.[0]; if (file) void file.text().then((text) => { restoreProject(parseProjectBackup(text)); setLastBackupProjectUpdatedAt(""); }); }} />
      </header>
      {error ? <div className="error-banner">{error}<button onClick={() => void useBrowserProject()}>Use browser project</button></div> : null}
      <div className={`workspace-grid ${canvasGridClass}`} style={canvasStyle}>
        <DocumentWorkspace project={currentProject} selectedDocumentId={selectedId} onArchiveDocument={handleArchiveDocument} onDeleteDocument={handleDeleteDocument} onImport={() => importRef.current?.click()} onRestoreDocument={handleRestoreDocument} onSelectDocument={setSelectedDocumentId} onUpdateProject={updateProject} />
        <TranscriptWorkspace document={selectedDocument} focusObservationId={focusObservationId} onFocusHandled={() => setFocusObservationId("")} project={currentProject} onOpenNotebook={(tab) => setNotebookTab(tab || "observations")} onUpdateProject={updateProject} />
        <ResearchNotebook activeTab={notebookTab} project={currentProject} selectedDocumentId={selectedId} onSelectDocument={setSelectedDocumentId} onTabChange={setNotebookTab} onUpdateProject={updateProject} />
        <section className={`thinking-shell ${canvasOpen ? "open" : "closed"}`}>
          {canvasOpen && canvasMode !== "fullscreen" ? <button
            aria-label="Resize Thinking Canvas"
            aria-orientation="horizontal"
            aria-valuemax={Math.max(240, window.innerHeight - 180)}
            aria-valuemin={240}
            aria-valuenow={canvasHeight}
            className="canvas-resize-handle"
            onKeyDown={handleResizeKeyDown}
            onPointerDown={handleResizePointerDown}
            onPointerMove={handleResizePointerMove}
            onPointerUp={handleResizePointerUp}
            onPointerCancel={handleResizePointerUp}
            title="Resize Thinking Canvas"
            type="button"
          ><span /><span /></button> : null}
          <div className="thinking-bar"><div className="thinking-tabs"><strong>Thinking Canvas</strong><button aria-pressed={canvasTab === "theory"} className={canvasTab === "theory" ? "active" : ""} onClick={() => openCanvas("theory")}>Theory map</button><button aria-pressed={canvasTab === "compare"} className={canvasTab === "compare" ? "active" : ""} onClick={() => openCanvas("compare")}>Compare</button><button aria-pressed={canvasTab === "export"} className={canvasTab === "export" ? "active" : ""} onClick={() => openCanvas("export")}>Export</button></div><div className="thinking-actions">{!canvasOpen ? <button className="secondary-button compact" onClick={() => openCanvas("theory")}>Open Thinking Canvas</button> : <>
            <div aria-label="Thinking Canvas display mode" className="canvas-mode-group" role="group">
              <button aria-pressed={canvasMode === "docked"} className={`icon-button ${canvasMode === "docked" ? "active" : ""}`} onClick={() => applyCanvasMode("docked")} title="Docked view"><PanelsTopLeft size={15} /></button>
              <button aria-pressed={canvasMode === "expanded"} className={`icon-button ${canvasMode === "expanded" ? "active" : ""}`} onClick={() => applyCanvasMode("expanded")} title="Expanded view"><Maximize2 size={15} /></button>
              <button aria-pressed={canvasMode === "fullscreen"} className={`icon-button ${canvasMode === "fullscreen" ? "active" : ""}`} onClick={() => applyCanvasMode("fullscreen")} title="Full screen view"><Maximize2 size={15} /></button>
            </div>
            {canvasMode !== "docked" ? <button className="secondary-button compact" onClick={() => applyCanvasMode("docked")}>Restore</button> : null}
            <button aria-label="Minimize Thinking Canvas" className="icon-button" onClick={minimizeCanvas} title="Minimize canvas"><Minimize2 size={16} /></button>
          </>}</div></div>
          {canvasOpen ? canvasTab === "export" ? <ExportPanel project={currentProject} /> : <ThinkingCanvas project={currentProject} mode={canvasTab} onRevealObservation={revealObservation} onUpdateProject={updateProject} onSelectDocument={setSelectedDocumentId} /> : null}
        </section>
      </div>
      {backupMessage ? <div className="toast-message">{backupMessage}</div> : null}
      {safetyPanelOpen ? <div className="composer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSafetyPanelOpen(false); }}><div className="observation-composer storage-guide" role="dialog" aria-modal="true" aria-label="Storage safety guide">
        <div className="composer-heading"><div><span>Storage Safety Guide</span><small>Quick reference without taking space while analyzing</small></div><button className="icon-button" onClick={() => setSafetyPanelOpen(false)}><ChevronDown className="rotate-180" size={17} /></button></div>
        <div className="storage-guide-grid">
          <span>Current mode</span><strong>{browserMode ? "Browser Mode" : "Folder Mode"}</strong>
          <span>Project</span><strong>{displayedProjectName}</strong>
          <span>Folder path</span><code>{browserMode ? "Stored in this browser profile" : (folderPathHint || "Path label not set yet")}</code>
        </div>
        <div className="mode-guidance compact-guidance">
          <div className="mode-guidance-copy">
            <strong>{browserMode ? "Browser Mode is for testing" : "Folder Mode is recommended"}</strong>
            <p>{browserMode ? "Browser Mode stores data in this browser profile using IndexedDB. For real research projects, use Folder Mode plus regular exported backups." : "Folder Mode writes your project as local files in your selected folder. Keep that folder somewhere backed up."}</p>
          </div>
        </div>
        <p className="permission-note panel-note">Folder permissions are controlled by the browser. Your project files remain in your folder even if reconnect is needed.</p>
        <section className="research-checklist compact-checklist" aria-label="Real research checklist">
          <strong>Before importing real data</strong>
          <ol>
            <li>Use Folder Mode</li>
            <li>Save the project folder somewhere backed up</li>
            <li>Export JSON backup after each session</li>
            <li>Do not commit real transcripts to GitHub</li>
          </ol>
        </section>
        <div className="composer-footer"><span>No storage data is changed by this panel.</span><div><button className="secondary-button" onClick={runStorageCheck}>Check Project Storage</button><button className="primary-button" onClick={() => setSafetyPanelOpen(false)}>Close</button></div></div>
      </div></div> : null}
      {storageCheck ? <div className="composer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setStorageCheck(null); }}><div className="observation-composer storage-check" role="dialog" aria-modal="true" aria-label="Project storage check">
        <div className="composer-heading"><div><span>Project Storage Check</span><small>Quick trust check before using real data</small></div><button className="icon-button" onClick={() => setStorageCheck(null)}><ChevronDown className="rotate-180" size={17} /></button></div>
        <div className="storage-grid">
          <span>Current mode</span><strong>{storageCheck.mode}</strong>
          <span>Project folder path</span><code>{storageCheck.path}</code>
          <span>project.json exists</span><strong>{storageCheck.projectJsonExists ? "Yes" : "No"}</strong>
          <span>Transcripts</span><strong>{storageCheck.transcripts}</strong>
          <span>Observations</span><strong>{storageCheck.observations}</strong>
          <span>Can write to storage</span><strong>{storageCheck.canWrite ? "Yes" : "No"}</strong>
          <span>Last saved time</span><strong>{storageCheck.lastSavedAt}</strong>
        </div>
        <div className="composer-footer"><span>Folder Mode is recommended for real research.</span><div><button className="primary-button" onClick={() => setStorageCheck(null)}>Close</button></div></div>
      </div></div> : null}
      <footer className="status-footer"><span>{repository?.mode === "folder" ? `Folder: ${repository.label}` : "Private browser project"}</span><span><Settings2 size={12} /> Local-first · no data leaves this device</span></footer>
    </main>
  );
}

function formatSaveTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

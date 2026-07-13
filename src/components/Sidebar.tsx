import { Archive, FileText, FolderPlus, Plus, RotateCcw, Search, SlidersHorizontal, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { updateDocumentMemo } from "../domain/commands";
import { hashContent, nowIso, recordBase, slug } from "../domain/project";
import type { DocumentRecord, Project } from "../types";

type DeleteMode = "keep-observations" | "delete-linked";
type Props = { project: Project; selectedDocumentId: string; onArchiveDocument: (id: string) => void; onDeleteDocument: (id: string, mode: DeleteMode) => Promise<void>; onImport: () => void; onRestoreDocument: (id: string) => void; onSelectDocument: (id: string) => void; onUpdateProject: (update: (project: Project) => Project) => void };

export function DocumentWorkspace({ project, selectedDocumentId, onArchiveDocument, onDeleteDocument, onImport, onRestoreDocument, onSelectDocument, onUpdateProject }: Props) {
  const [search, setSearch] = useState("");
  const [metadataOpen, setMetadataOpen] = useState(true);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<{ id: string; title: string } | null>(null);
  const [deleteMode, setDeleteMode] = useState<DeleteMode>("delete-linked");
  const [draft, setDraft] = useState({ title: "", filename: "", participant: "", content: "" });
  const documents = useMemo(() => project.documents.filter((item) => `${item.title} ${item.filename} ${item.participantId || ""}`.toLowerCase().includes(search.toLowerCase())), [project.documents, search]);
  const activeDocuments = useMemo(() => documents.filter((item) => !item.metadata._archivedAt), [documents]);
  const archivedDocuments = useMemo(() => documents.filter((item) => item.metadata._archivedAt), [documents]);
  const groups = useMemo(() => groupDocuments(activeDocuments), [activeDocuments]);
  const selected = project.documents.find((item) => item.id === selectedDocumentId);
  const documentTags = selected ? project.tags.filter((tag) => project.observations.some((observation) => observation.documentId === selected.id && observation.tagIds.includes(tag.id))) : [];

  function updateMetadata(key: string, value: string) {
    if (!selected) return;
    onUpdateProject((current) => ({ ...current, updatedAt: nowIso(), documents: current.documents.map((item) => item.id === selected.id ? { ...item, metadata: { ...item.metadata, [key]: value }, updatedAt: nowIso() } : item) }));
  }

  function createDocument() {
    const title = draft.title.trim() || "Untitled transcript";
    const filenameBase = draft.filename.trim() || `${slug(title) || "transcript"}.md`;
    const filename = uniqueFilename(filenameBase, project.documents);
    const at = nowIso();
    const document: DocumentRecord = {
      ...recordBase(filename, at),
      filename,
      title,
      kind: "interview",
      participantId: draft.participant.trim() || undefined,
      participantLabel: draft.participant.trim() || undefined,
      metadata: {},
      content: draft.content,
      contentHash: hashContent(draft.content),
    };
    onUpdateProject((current) => ({ ...current, updatedAt: at, documents: [...current.documents, document] }));
    onSelectDocument(document.id);
    setDraft({ title: "", filename: "", participant: "", content: "" });
    setCreatorOpen(false);
  }

  return <aside className="document-workspace panel">
    <div className="panel-heading"><div><span>Documents</span><small>{project.documents.length}</small></div><div className="panel-actions"><button className="icon-button" onClick={() => setCreatorOpen(true)} title="Create transcript"><Plus size={16} /></button><button className="icon-button" onClick={onImport} title="Import transcript files"><FolderPlus size={16} /></button></div></div>
    <div className="panel-search"><Search size={14} /><input onChange={(event) => setSearch(event.target.value)} placeholder="Search transcripts" value={search} /><SlidersHorizontal size={14} /></div>
    <div className="document-list">
      {activeDocuments.length === 0 ? <div className="empty-state"><FileText size={22} /><strong>No transcripts yet. Create or import your first transcript.</strong><span>TrendCanvas will show transcript files from your project folder here.</span><button onClick={() => setCreatorOpen(true)}>Create transcript</button></div> : null}
      {[...groups.entries()].map(([group, items]) => <section className="participant-group" key={group}>
        <div className="group-label"><span>{group}</span><small>{items.length}</small></div>
        {items.map((document) => {
          const count = project.observations.filter((item) => item.documentId === document.id).length;
          return <div className={`document-row ${selectedDocumentId === document.id ? "selected" : ""}`} key={document.id}><button className="document-main" onClick={() => onSelectDocument(document.id)}><FileText size={15} /><span><strong>{document.title}</strong><small>{document.filename} · {count} obs.</small></span></button><div className="document-actions"><button className="icon-button small" onClick={() => onArchiveDocument(document.id)} title="Archive transcript"><Archive size={13} /></button><button className="icon-button small" onClick={() => { setDeleteDialog({ id: document.id, title: document.title }); setDeleteMode("delete-linked"); }} title="Delete transcript permanently"><Trash2 size={13} /></button></div></div>;
        })}
      </section>)}
      {archivedDocuments.length ? <section className="participant-group">
        <div className="group-label"><span>Archived</span><small>{archivedDocuments.length}</small></div>
        {archivedDocuments.map((document) => {
          const count = project.observations.filter((item) => item.documentId === document.id).length;
          return <div className="document-row archived" key={document.id}><button className="document-main" onClick={() => onSelectDocument(document.id)}><FileText size={15} /><span><strong>{document.title}</strong><small>{document.filename} · {count} obs.</small></span></button><div className="document-actions"><button className="icon-button small" onClick={() => onRestoreDocument(document.id)} title="Restore transcript"><RotateCcw size={13} /></button><button className="icon-button small" onClick={() => { setDeleteDialog({ id: document.id, title: document.title }); setDeleteMode("delete-linked"); }} title="Delete transcript permanently"><Trash2 size={13} /></button></div></div>;
        })}
      </section> : null}
    </div>
    {selected ? <div className="document-details">
      <button className="details-title" onClick={() => setMetadataOpen((value) => !value)}><span>Metadata</span><small>{metadataOpen ? "−" : "+"}</small></button>
      {metadataOpen ? <div className="metadata-grid">
        <label>Participant<input value={selected.participantLabel || ""} onChange={(event) => onUpdateProject((current) => ({ ...current, documents: current.documents.map((item) => item.id === selected.id ? { ...item, participantLabel: event.target.value, participantId: event.target.value } : item) }))} /></label>
        <label>Document type<select value={selected.kind} onChange={(event) => onUpdateProject((current) => ({ ...current, documents: current.documents.map((item) => item.id === selected.id ? { ...item, kind: event.target.value as typeof item.kind } : item) }))}><option value="interview">Interview</option><option value="field-note">Field note</option><option value="other">Other</option></select></label>
        {[["Role", "role"], ["Interview date", "date"], ["Researcher", "researcher"]].map(([label, key]) => <label key={key}>{label}<input value={selected.metadata[key] || ""} onChange={(event) => updateMetadata(key, event.target.value)} placeholder="Add…" /></label>)}
      </div> : null}
      <label className="memo-field transcript-memo"><span>Transcript memo</span><small>Notes about the whole participant or interview.</small><textarea rows={4} value={selected.metadata.memo || ""} onChange={(event) => onUpdateProject((current) => updateDocumentMemo(current, selected.id, event.target.value))} placeholder="This participant repeatedly describes rebuilding context after interruptions." /></label>
      <div className="document-tags"><span>Tags in document</span>{documentTags.length ? <div>{documentTags.map((tag) => <em style={{ backgroundColor: tag.color }} key={tag.id}>{tag.name}</em>)}</div> : <small>No tags yet</small>}</div>
      {!selected.metadata._archivedAt ? <button className="neutral-text" onClick={() => onArchiveDocument(selected.id)}><Archive size={13} />Archive transcript</button> : <button className="neutral-text" onClick={() => onRestoreDocument(selected.id)}><RotateCcw size={13} />Restore transcript</button>}
      <button className="danger-text" onClick={() => { setDeleteDialog({ id: selected.id, title: selected.title }); setDeleteMode("delete-linked"); }}><Trash2 size={13} />Delete transcript permanently</button>
    </div> : null}
    {creatorOpen ? <div className="composer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreatorOpen(false); }}><div className="observation-composer transcript-create" role="dialog" aria-modal="true" aria-label="Create transcript">
      <div className="composer-heading"><div><span>New transcript</span><small>Stored in this local TrendCanvas project</small></div><button className="icon-button" onClick={() => setCreatorOpen(false)}><X size={17} /></button></div>
      <label className="field-label">Title<input autoFocus value={draft.title} onChange={(event) => setDraft((value) => ({ ...value, title: event.target.value }))} placeholder="P99 persistence test" /></label>
      <label className="field-label">Filename<input value={draft.filename} onChange={(event) => setDraft((value) => ({ ...value, filename: event.target.value }))} placeholder="P99-persistence-test.md" /></label>
      <label className="field-label">Participant<input value={draft.participant} onChange={(event) => setDraft((value) => ({ ...value, participant: event.target.value }))} placeholder="P99" /></label>
      <label className="field-label">Transcript text<textarea rows={12} value={draft.content} onChange={(event) => setDraft((value) => ({ ...value, content: event.target.value }))} placeholder="Interviewer: ...&#10;&#10;Participant: ..." /></label>
      <div className="composer-footer"><span>Markdown and text only</span><div><button className="secondary-button" onClick={() => setCreatorOpen(false)}>Cancel</button><button className="primary-button" disabled={!draft.content.trim()} onClick={createDocument}><Plus size={15} />Create transcript</button></div></div>
    </div></div> : null}
    {deleteDialog ? <div className="composer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDeleteDialog(null); }}><div className="observation-composer delete-dialog" role="dialog" aria-modal="true" aria-label="Delete transcript">
      <div className="composer-heading"><div><span>Delete transcript</span><small>{deleteDialog.title}</small></div><button className="icon-button" onClick={() => setDeleteDialog(null)}><X size={17} /></button></div>
      <p className="dialog-copy">This will delete the transcript and its linked annotations/observations unless you choose to keep them.</p>
      <label className="choice-row">
        <input checked={deleteMode === "keep-observations"} name="delete-mode" onChange={() => setDeleteMode("keep-observations")} type="radio" />
        <span>Delete transcript only, but keep observations as orphaned records</span>
      </label>
      <label className="choice-row">
        <input checked={deleteMode === "delete-linked"} name="delete-mode" onChange={() => setDeleteMode("delete-linked")} type="radio" />
        <span>Delete transcript and linked annotations/observations</span>
      </label>
      <div className="composer-footer"><span>Folder Mode also removes the transcript file from <code>transcripts/</code>.</span><div><button className="secondary-button" onClick={() => setDeleteDialog(null)}>Cancel</button><button className="primary-button danger" onClick={() => void onDeleteDocument(deleteDialog.id, deleteMode).then(() => setDeleteDialog(null))}><Trash2 size={15} />Delete transcript</button></div></div>
    </div></div> : null}
  </aside>;
}

function groupDocuments(documents: Project["documents"]): Map<string, Project["documents"]> {
  const result = new Map<string, Project["documents"]>();
  documents.forEach((document) => { const key = document.participantLabel || "Other documents"; result.set(key, [...(result.get(key) || []), document]); });
  return result;
}

function uniqueFilename(filename: string, documents: Project["documents"]): string {
  const normalized = /\.(md|txt)$/i.test(filename) ? filename : `${filename}.md`;
  if (!documents.some((document) => document.filename === normalized || document.id === normalized)) return normalized;
  const extension = normalized.match(/\.(md|txt)$/i)?.[0] || ".md";
  const base = normalized.replace(/\.(md|txt)$/i, "");
  let suffix = 2;
  let candidate = `${base}-${suffix}${extension}`;
  while (documents.some((document) => document.filename === candidate || document.id === candidate)) {
    suffix += 1;
    candidate = `${base}-${suffix}${extension}`;
  }
  return candidate;
}

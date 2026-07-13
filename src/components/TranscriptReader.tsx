import { Check, MessageSquarePlus, Pencil, Tag as TagIcon, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createObservationFromSelection, updateDocumentContent } from "../domain/commands";
import { normalizeTrendText } from "../domain/trendSuggestions";
import { TrendNamingGuide, TrendSuggestionPanel } from "./TrendSuggestionPanel";
import type { AnnotationColor, DocumentRecord, Project } from "../types";

type SelectionDraft = { quote: string; startOffset: number; endOffset: number; x: number; y: number };
type Props = { document?: DocumentRecord; project: Project; focusObservationId?: string; onFocusHandled: () => void; onOpenNotebook: () => void; onUpdateProject: (update: (project: Project) => Project) => void };
const colors: Array<{ id: AnnotationColor; label: string; key: string }> = [
  { id: "important", label: "Important", key: "1" }, { id: "question", label: "Question", key: "2" }, { id: "contradiction", label: "Contradiction", key: "3" }, { id: "evidence", label: "Evidence", key: "4" },
];

export function TranscriptWorkspace({ document, project, focusObservationId, onFocusHandled, onOpenNotebook, onUpdateProject }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<SelectionDraft | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [color, setColor] = useState<AnnotationColor>("important");
  const [note, setNote] = useState("");
  const [tags, setTags] = useState("");
  const [trendIds, setTrendIds] = useState<string[]>([]);
  const [newTrendTitle, setNewTrendTitle] = useState("");
  const [dismissedTrendDrafts, setDismissedTrendDrafts] = useState<string[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorText, setEditorText] = useState("");
  const activeTrends = useMemo(() => project.trends.filter((trend) => !trend.archivedAt), [project.trends]);
  const annotations = useMemo(() => project.annotations.filter((item) => item.documentId === document?.id && item.anchorStatus === "anchored").sort((a, b) => a.startOffset - b.startOffset), [document?.id, project.annotations]);

  if (!document) return <section className="transcript-workspace panel"><div className="empty-state large"><strong>{project.documents.length ? "Select a document" : "No transcripts yet. Create or import your first transcript."}</strong><span>{project.documents.length ? "Choose a transcript from the document workspace." : "Your transcript will appear here once you create one or import it from your project folder."}</span></div></section>;

  const focusedAnnotation = focusObservationId ? project.annotations.find((item) => item.observationId === focusObservationId && item.documentId === document.id) : undefined;

  useEffect(() => {
    if (!focusedAnnotation) return;
    const element = rootRef.current?.querySelector<HTMLElement>(`[data-annotation-id="${focusedAnnotation.id}"]`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      element.classList.add("focused");
      window.setTimeout(() => element.classList.remove("focused"), 1800);
    }
    onFocusHandled();
  }, [focusedAnnotation, onFocusHandled]);

  function captureSelection() {
    const nativeSelection = window.getSelection();
    const root = rootRef.current;
    if (!nativeSelection || nativeSelection.isCollapsed || !root || !nativeSelection.rangeCount || !root.contains(nativeSelection.anchorNode)) { setSelection(null); return; }
    const range = nativeSelection.getRangeAt(0);
    const before = range.cloneRange(); before.selectNodeContents(root); before.setEnd(range.startContainer, range.startOffset);
    const startOffset = before.toString().length;
    const quote = range.toString().trim();
    if (!quote) { setSelection(null); return; }
    const leading = range.toString().indexOf(quote);
    const rect = range.getBoundingClientRect();
    setSelection({ quote, startOffset: startOffset + leading, endOffset: startOffset + leading + quote.length, x: Math.min(window.innerWidth - 210, Math.max(16, rect.left + rect.width / 2)), y: Math.max(64, rect.top - 10) });
  }

  function saveObservation() {
    if (!selection || !note.trim()) return;
    onUpdateProject((current) => createObservationFromSelection(current, { documentId: document!.id, startOffset: selection.startOffset, endOffset: selection.endOffset, quote: selection.quote, note: note.trim(), author: current.defaultAuthor, color, tagNames: tags.split(","), trendIds, newTrendTitle }));
    setComposerOpen(false); setSelection(null); setNote(""); setTags(""); setTrendIds([]); setNewTrendTitle(""); setDismissedTrendDrafts([]); window.getSelection()?.removeAllRanges(); onOpenNotebook();
  }

  function openEditor() {
    setEditorText(document!.content);
    setEditorOpen(true);
  }

  function saveTranscriptEdit() {
    onUpdateProject((current) => updateDocumentContent(current, document!.id, editorText));
    setEditorOpen(false);
  }

  return <section className="transcript-workspace panel">
    <div className="transcript-header"><div><h1>{document.title}</h1><span>{document.participantLabel || "Unassigned participant"} · {document.kind.replace("-", " ")} · {document.filename}</span></div><div><span className="annotation-count">{annotations.length} highlights</span><button className="secondary-button compact" onClick={openEditor} title="Edit transcript text"><Pencil size={14} />Edit transcript</button></div></div>
    <div className="transcript-scroll"><div className="transcript-page" onMouseUp={captureSelection} ref={rootRef}>{renderAnnotatedText(document.content, annotations, (observationId) => { if (observationId) onOpenNotebook(); })}</div></div>
    {selection && !composerOpen ? <button className="selection-action" style={{ left: selection.x, top: selection.y }} onClick={() => setComposerOpen(true)}><MessageSquarePlus size={15} />Create observation</button> : null}
    {composerOpen && selection ? <div className="composer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setComposerOpen(false); }}><div className="observation-composer" role="dialog" aria-modal="true" aria-label="Create observation">
      <div className="composer-heading"><div><span>New observation</span><small>{document.title}</small></div><button className="icon-button" onClick={() => setComposerOpen(false)}><X size={17} /></button></div>
      <blockquote>{selection.quote}</blockquote>
      <div className="helper-copy inside-composer"><strong>Observation</strong><span>A specific analytic note connected to a quote.</span></div>
      <fieldset className="color-picker"><legend>Highlight meaning</legend>{colors.map((item) => <button className={`color-choice ${item.id} ${color === item.id ? "selected" : ""}`} key={item.id} onClick={() => setColor(item.id)}><i />{item.label}<kbd>{item.key}</kbd></button>)}</fieldset>
      <label className="field-label">Analytic observation<textarea autoFocus rows={5} value={note} onChange={(event) => setNote(event.target.value)} placeholder="What does this excerpt suggest? Capture interpretation, not summary." /></label>
      <label className="field-label"><span><TagIcon size={14} />Tags</span><input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="sensemaking, coordination" /></label>
      <label className="field-label">Connect to trends<select multiple value={trendIds} onChange={(event) => setTrendIds(Array.from(event.target.selectedOptions, (option) => option.value))}>{activeTrends.map((trend) => <option key={trend.id} value={trend.id}>{trend.title}</option>)}</select><small>Choose an existing trend, or create a new one below.</small></label>
      <label className="field-label">Create new trend (optional)<input value={newTrendTitle} onChange={(event) => setNewTrendTitle(event.target.value)} placeholder="Researchers recover context after interruptions" /></label>
      <TrendNamingGuide />
      <TrendSuggestionPanel project={project} draft={newTrendTitle} dismissedDrafts={dismissedTrendDrafts} onUseTrend={(trend) => { setTrendIds((current) => current.includes(trend.id) ? current : [...current, trend.id]); setNewTrendTitle(""); }} onDismissDraft={(draft) => setDismissedTrendDrafts((current) => [...new Set([...current, normalizeTrendText(draft)])])} />
      <div className="link-helper"><strong>{trendIds.length || newTrendTitle.trim() ? "This observation will be linked to a trend." : "No trend linked yet."}</strong><span>Trend: A larger pattern that connects multiple observations.</span></div>
      <div className="composer-footer"><span>Author · {project.defaultAuthor}</span><div><button className="secondary-button" onClick={() => setComposerOpen(false)}>Cancel</button><button className="primary-button" disabled={!note.trim()} onClick={saveObservation}><Check size={15} />Save observation</button></div></div>
    </div></div> : null}
    {editorOpen ? <div className="composer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditorOpen(false); }}><div className="transcript-editor" role="dialog" aria-modal="true" aria-label="Edit transcript">
      <div className="composer-heading"><div><span>Edit transcript</span><small>{document.title}</small></div><button className="icon-button" onClick={() => setEditorOpen(false)}><X size={17} /></button></div>
      <p>Edits are saved locally. Existing highlights are re-linked only when the exact quote still appears once.</p>
      <textarea autoFocus value={editorText} onChange={(event) => setEditorText(event.target.value)} />
      <div className="composer-footer"><span>{document.filename}</span><div><button className="secondary-button" onClick={() => setEditorOpen(false)}>Cancel</button><button className="primary-button" onClick={saveTranscriptEdit}><Check size={15} />Save transcript</button></div></div>
    </div></div> : null}
  </section>;
}

function renderAnnotatedText(content: string, annotations: Project["annotations"], onOpen: (id?: string) => void) {
  const pieces: JSX.Element[] = []; let cursor = 0;
  annotations.forEach((annotation) => {
    if (annotation.startOffset < cursor || annotation.endOffset > content.length) return;
    pieces.push(<span key={`text-${cursor}`}>{content.slice(cursor, annotation.startOffset)}</span>);
    pieces.push(<mark className={`annotation ${annotation.color}`} data-annotation-id={annotation.id} key={annotation.id} onClick={() => onOpen(annotation.observationId)} title={`${annotation.color} highlight`}>{content.slice(annotation.startOffset, annotation.endOffset)}</mark>);
    cursor = annotation.endOffset;
  });
  pieces.push(<span key={`text-${cursor}`}>{content.slice(cursor)}</span>);
  return pieces;
}

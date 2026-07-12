import { Archive, ArrowUpRight, FileText, Filter, Lightbulb, Merge, MoreHorizontal, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { archiveTrend, createTrend, deleteTag, deleteTrend, linkObservationToTrend, mergeTags, renameTag, restoreTrend } from "../domain/commands";
import { nextId, nowIso, recordBase, slug } from "../domain/project";
import type { Memo, Pattern, Project, Tag, Trend } from "../types";

export type NotebookTab = "observations" | "tags" | "patterns" | "trends" | "memos";
type Props = { activeTab: NotebookTab; project: Project; selectedDocumentId: string; onSelectDocument: (id: string) => void; onTabChange: (tab: NotebookTab) => void; onUpdateProject: (update: (project: Project) => Project) => void };
const tabs: Array<{ id: NotebookTab; label: string }> = [{ id: "observations", label: "Observations" }, { id: "tags", label: "Tags" }, { id: "patterns", label: "Patterns" }, { id: "trends", label: "Trends" }, { id: "memos", label: "Memos" }];

export function ResearchNotebook(props: Props) {
  const { activeTab, project, onTabChange } = props;
  const counts: Record<NotebookTab, number> = { observations: project.observations.length, tags: project.tags.length, patterns: project.patterns.length, trends: project.trends.length, memos: project.memos.length };
  return <aside className="research-notebook panel"><div className="notebook-tabs">{tabs.map((tab) => <button className={activeTab === tab.id ? "active" : ""} key={tab.id} onClick={() => onTabChange(tab.id)}>{tab.label}<small>{counts[tab.id]}</small></button>)}</div><div className="notebook-body">
    {activeTab === "observations" ? <ObservationList {...props} /> : null}
    {activeTab === "tags" ? <TagManager {...props} /> : null}
    {activeTab === "patterns" ? <PatternBoard {...props} /> : null}
    {activeTab === "trends" ? <TrendBoard {...props} /> : null}
    {activeTab === "memos" ? <MemoBoard {...props} /> : null}
  </div></aside>;
}

function ObservationList({ project, selectedDocumentId, onSelectDocument, onUpdateProject }: Props) {
  const [scope, setScope] = useState<"document" | "all">("document"); const [search, setSearch] = useState("");
  const [newTrendByObservation, setNewTrendByObservation] = useState<Record<string, string>>({});
  const observations = useMemo(() => [...project.observations.filter((item) => (scope === "all" || item.documentId === selectedDocumentId) && `${item.quote} ${item.note}`.toLowerCase().includes(search.toLowerCase()))].reverse(), [project.observations, scope, search, selectedDocumentId]);
  const activeTrends = useMemo(() => project.trends.filter((trend) => !trend.archivedAt), [project.trends]);
  function updateLinks(id: string, key: "patternIds" | "trendIds", value: string) { onUpdateProject((current) => ({
    ...current,
    observations: current.observations.map((item) => item.id === id ? { ...item, [key]: value ? [value] : [], updatedAt: nowIso() } : item),
    patterns: key === "patternIds" ? current.patterns.map((item) => ({ ...item, observationIds: item.id === value ? [...new Set([...item.observationIds, id])] : item.observationIds.filter((observationId) => observationId !== id) })) : current.patterns,
    trends: key === "trendIds" ? current.trends.map((item) => ({ ...item, observationIds: item.id === value ? [...new Set([...item.observationIds, id])] : item.observationIds.filter((observationId) => observationId !== id) })) : current.trends,
    updatedAt: nowIso(),
  })); }
  function createTrendFromObservation(observationId: string) {
    const draft = newTrendByObservation[observationId]?.trim();
    if (!draft) return;
    onUpdateProject((current) => {
      const withTrend = createTrend(current, draft);
      const trend = withTrend.trends.find((item) => item.title.toLocaleLowerCase() === draft.toLocaleLowerCase());
      return trend ? linkObservationToTrend(withTrend, observationId, trend.id) : withTrend;
    });
    setNewTrendByObservation((current) => ({ ...current, [observationId]: "" }));
  }
  function remove(id: string) { if (!confirm(`Delete observation ${id}?`)) return; onUpdateProject((current) => ({ ...current, observations: current.observations.filter((item) => item.id !== id), annotations: current.annotations.filter((item) => item.observationId !== id), patterns: current.patterns.map((item) => ({ ...item, observationIds: item.observationIds.filter((value) => value !== id) })), trends: current.trends.map((item) => ({ ...item, observationIds: item.observationIds.filter((value) => value !== id) })) })); }
  return <><div className="notebook-toolbar"><select value={scope} onChange={(event) => setScope(event.target.value as typeof scope)}><option value="document">Current document</option><option value="all">All observations</option></select><button className="icon-button" title="Filter observations"><Filter size={15} /></button><button className="icon-button" title="More options"><MoreHorizontal size={15} /></button></div><label className="notebook-search"><Search size={14} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search observations" /></label>
    <div className="helper-copy"><strong>Observation</strong><span>A specific analytic note connected to a quote.</span></div>
    <div className="observation-list">{observations.length === 0 ? <Empty icon={<Lightbulb size={22} />} title="No observations here" text="Highlight an excerpt in the transcript to capture an analytic observation." /> : observations.map((observation) => {
      const document = project.documents.find((item) => item.id === observation.documentId); const annotation = project.annotations.find((item) => item.id === observation.annotationId); const tags = project.tags.filter((item) => observation.tagIds.includes(item.id));
      const linkedTrend = project.trends.find((trend) => trend.id === observation.trendIds[0]);
      return <article className={`observation-card ${annotation?.color || "important"}`} key={observation.id}><div className="observation-top"><small>{observation.id}</small><button className="icon-button" onClick={() => remove(observation.id)} title="Delete observation"><Trash2 size={14} /></button></div><h3>{observation.note}</h3><blockquote>“{observation.quote}”</blockquote><div className="tag-row">{tags.map((tag) => <span style={{ backgroundColor: tag.color }} key={tag.id}>{tag.name}</span>)}</div><div className="observation-links"><label>Pattern<select value={observation.patternIds[0] || ""} onChange={(event) => updateLinks(observation.id, "patternIds", event.target.value)}><option value="">Not grouped</option>{project.patterns.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label><label>Trend<select value={observation.trendIds[0] || ""} onChange={(event) => onUpdateProject((current) => linkObservationToTrend(current, observation.id, event.target.value))}><option value="">Not connected</option>{activeTrends.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label></div><div className="link-helper"><strong>{linkedTrend ? `Linked trend: ${linkedTrend.title}` : "Linked trend: none yet"}</strong><span>Connect this observation to a larger pattern when it starts repeating across participants.</span></div><div className="inline-linker"><input value={newTrendByObservation[observation.id] || ""} onChange={(event) => setNewTrendByObservation((current) => ({ ...current, [observation.id]: event.target.value }))} placeholder="Create a new trend from this observation" /><button className="secondary-button compact" onClick={() => createTrendFromObservation(observation.id)}>New trend</button></div><button className="source-link" onClick={() => onSelectDocument(observation.documentId)}><FileText size={13} />{document?.title || observation.documentId}<ArrowUpRight size={13} /></button></article>;
    })}</div></>;
}

function TagManager({ project, onUpdateProject }: Props) {
  const [name, setName] = useState("");
  const [mergeDrafts, setMergeDrafts] = useState<Record<string, string>>({});
  function add() { const value = name.trim(); if (!value || project.tags.some((tag) => tag.name.toLowerCase() === value.toLowerCase())) return; onUpdateProject((current) => ({ ...current, tags: [...current.tags, { ...recordBase(`TAG-${slug(value)}`, nowIso()), name: value, color: "#e8eef7" }] })); setName(""); }
  function rename(id: string, value: string) { onUpdateProject((current) => renameTag(current, id, value)); }
  function remove(id: string) {
    const tag = project.tags.find((item) => item.id === id);
    if (!tag) return;
    if (!confirm(`Delete tag "${tag.name}"? Existing observations will keep their notes but lose this tag.`)) return;
    onUpdateProject((current) => deleteTag(current, id));
  }
  function merge(id: string) {
    const targetId = mergeDrafts[id];
    if (!targetId) return;
    const source = project.tags.find((item) => item.id === id);
    const target = project.tags.find((item) => item.id === targetId);
    if (!source || !target) return;
    if (!confirm(`Merge tag "${source.name}" into "${target.name}"?`)) return;
    onUpdateProject((current) => mergeTags(current, id, targetId));
    setMergeDrafts((current) => ({ ...current, [id]: "" }));
  }
  return <EntitySection title="Codebook" description="Tags stay consistent across the project." value={name} onValue={setName} onAdd={add} placeholder="New tag name"><div className="helper-copy"><strong>Tags</strong><span>Use tags for smaller coding labels. Merge or delete rough tags like “ff” once your codebook settles.</span></div>{project.tags.map((tag) => <div className="entity-row tag-manager-row" key={tag.id}><input className="color-input" type="color" value={normalizeColor(tag.color)} onChange={(event) => onUpdateProject((current) => ({ ...current, tags: current.tags.map((item) => item.id === tag.id ? { ...item, color: event.target.value } : item) }))} /><input value={tag.name} onChange={(event) => rename(tag.id, event.target.value)} /><small>{project.observations.filter((item) => item.tagIds.includes(tag.id)).length}</small><button className="icon-button small" onClick={() => remove(tag.id)} title="Delete tag"><Trash2 size={13} /></button><div className="entity-merge"><select value={mergeDrafts[tag.id] || ""} onChange={(event) => setMergeDrafts((current) => ({ ...current, [tag.id]: event.target.value }))}><option value="">Merge into…</option>{project.tags.filter((item) => item.id !== tag.id).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select><button className="secondary-button compact" onClick={() => merge(tag.id)} disabled={!mergeDrafts[tag.id]}><Merge size={13} />Merge</button></div></div>)}</EntitySection>;
}

function PatternBoard({ project, onUpdateProject }: Props) {
  const [title, setTitle] = useState("");
  function add() { if (!title.trim()) return; const item: Pattern = { ...recordBase(nextId("PATT", project.patterns), nowIso()), title: title.trim(), description: "", observationIds: [], memoIds: [], status: "candidate" }; onUpdateProject((current) => ({ ...current, patterns: [...current.patterns, item] })); setTitle(""); }
  return <EntitySection title="Emerging patterns" description="Group observations before making a broader thematic claim." value={title} onValue={setTitle} onAdd={add} placeholder="Name an emerging pattern">{project.patterns.map((item) => <AnalyticEntity key={item.id} item={item} count={project.observations.filter((obs) => obs.patternIds.includes(item.id)).length} countLabel="observations" statuses={["candidate", "developing", "stable"]} onTitle={(value) => onUpdateProject((current) => ({ ...current, patterns: current.patterns.map((record) => record.id === item.id ? { ...record, title: value, updatedAt: nowIso() } : record) }))} onDescription={(value) => onUpdateProject((current) => ({ ...current, patterns: current.patterns.map((record) => record.id === item.id ? { ...record, description: value, updatedAt: nowIso() } : record) }))} onStatus={(value) => onUpdateProject((current) => ({ ...current, patterns: current.patterns.map((record) => record.id === item.id ? { ...record, status: value as Pattern["status"], updatedAt: nowIso() } : record) }))} />)}</EntitySection>;
}

function TrendBoard({ project, onUpdateProject }: Props) {
  const [title, setTitle] = useState("");
  const activeTrends = project.trends.filter((trend) => !trend.archivedAt);
  const archivedTrends = project.trends.filter((trend) => trend.archivedAt);
  function add() { if (!title.trim()) return; onUpdateProject((current) => createTrend(current, title.trim())); setTitle(""); }
  function remove(id: string) {
    const trend = project.trends.find((item) => item.id === id);
    if (!trend) return;
    if (!confirm(`Delete trend "${trend.title}"? Linked observations will be kept and unlinked.`)) return;
    onUpdateProject((current) => deleteTrend(current, id));
  }
  return <EntitySection title="Trends" description="Develop patterns into evidence-backed analytical directions." value={title} onValue={setTitle} onAdd={add} placeholder="Name an emerging trend"><div className="helper-copy"><strong>Trend</strong><span>A larger pattern that connects multiple observations.</span></div><ul className="example-list"><li>Caregivers detect decline before clinical validation</li><li>Caregivers become advocates when subtle symptoms are dismissed</li><li>Healthcare systems overlook caregiver expertise</li></ul>{activeTrends.map((item) => <AnalyticEntity key={item.id} item={item} count={project.observations.filter((obs) => obs.trendIds.includes(item.id)).length} countLabel="observations" statuses={["emerging", "supported", "contested"]} onTitle={(value) => onUpdateProject((current) => ({ ...current, trends: current.trends.map((record) => record.id === item.id ? { ...record, title: value, updatedAt: nowIso() } : record) }))} onDescription={(value) => onUpdateProject((current) => ({ ...current, trends: current.trends.map((record) => record.id === item.id ? { ...record, description: value, updatedAt: nowIso() } : record) }))} onStatus={(value) => onUpdateProject((current) => ({ ...current, trends: current.trends.map((record) => record.id === item.id ? { ...record, status: value as Trend["status"], updatedAt: nowIso() } : record) }))} footer={<div className="entity-actions"><button className="secondary-button compact" onClick={() => onUpdateProject((current) => archiveTrend(current, item.id))}><Archive size={13} />Archive</button><button className="secondary-button compact" onClick={() => remove(item.id)}><Trash2 size={13} />Delete</button></div>} />)}{archivedTrends.length ? <div className="archived-section"><strong>Archived trends</strong>{archivedTrends.map((item) => <AnalyticEntity key={item.id} item={item} count={project.observations.filter((obs) => obs.trendIds.includes(item.id)).length} countLabel="observations" statuses={["emerging", "supported", "contested"]} onTitle={(value) => onUpdateProject((current) => ({ ...current, trends: current.trends.map((record) => record.id === item.id ? { ...record, title: value, updatedAt: nowIso() } : record) }))} onDescription={(value) => onUpdateProject((current) => ({ ...current, trends: current.trends.map((record) => record.id === item.id ? { ...record, description: value, updatedAt: nowIso() } : record) }))} onStatus={(value) => onUpdateProject((current) => ({ ...current, trends: current.trends.map((record) => record.id === item.id ? { ...record, status: value as Trend["status"], updatedAt: nowIso() } : record) }))} footer={<div className="entity-actions"><button className="secondary-button compact" onClick={() => onUpdateProject((current) => restoreTrend(current, item.id))}><RotateCcw size={13} />Restore</button><button className="secondary-button compact" onClick={() => remove(item.id)}><Trash2 size={13} />Delete</button></div>} />)}</div> : null}</EntitySection>;
}

function MemoBoard({ project, onUpdateProject }: Props) {
  const [title, setTitle] = useState("");
  function add() { if (!title.trim()) return; const item: Memo = { ...recordBase(nextId("M", project.memos), nowIso()), title: title.trim(), body: "", memoType: "analytic", author: project.defaultAuthor, linkedEntityIds: [] }; onUpdateProject((current) => ({ ...current, memos: [...current.memos, item] })); setTitle(""); }
  return <EntitySection title="Research memos" description="Keep analytic, methodological, theoretical, and reflexive thinking beside the evidence." value={title} onValue={setTitle} onAdd={add} placeholder="Start a memo">{project.memos.map((item) => <article className="memo-card" key={item.id}><div><input value={item.title} onChange={(event) => onUpdateProject((current) => ({ ...current, memos: current.memos.map((value) => value.id === item.id ? { ...value, title: event.target.value } : value) }))} /><select value={item.memoType} onChange={(event) => onUpdateProject((current) => ({ ...current, memos: current.memos.map((value) => value.id === item.id ? { ...value, memoType: event.target.value as Memo["memoType"] } : value) }))}><option value="analytic">Analytic</option><option value="methodological">Methodological</option><option value="theoretical">Theoretical</option><option value="reflexive">Reflexive</option></select></div><textarea value={item.body} onChange={(event) => onUpdateProject((current) => ({ ...current, memos: current.memos.map((value) => value.id === item.id ? { ...value, body: event.target.value, updatedAt: nowIso() } : value) }))} placeholder="Develop the thought…" rows={5} /></article>)}</EntitySection>;
}

function EntitySection({ title, description, value, onValue, onAdd, placeholder, children }: { title: string; description: string; value: string; onValue: (value: string) => void; onAdd: () => void; placeholder: string; children: React.ReactNode }) { return <><div className="entity-intro"><h2>{title}</h2><p>{description}</p><div><input value={value} onChange={(event) => onValue(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") onAdd(); }} placeholder={placeholder} /><button className="primary-button" onClick={onAdd}><Plus size={14} />Add</button></div></div><div className="entity-list">{children}</div></>; }
function AnalyticEntity({ item, count, countLabel, statuses, onTitle, onDescription, onStatus, footer }: { item: Pattern | Trend; count: number; countLabel: string; statuses: string[]; onTitle: (value: string) => void; onDescription: (value: string) => void; onStatus: (value: string) => void; footer?: ReactNode }) { return <article className="analytic-card"><input className="entity-title-input" value={item.title} onChange={(event) => onTitle(event.target.value)} /><textarea rows={3} value={item.description} onChange={(event) => onDescription(event.target.value)} placeholder="Describe what this means and where it appears…" /><div><select value={item.status} onChange={(event) => onStatus(event.target.value)}>{statuses.map((status) => <option value={status} key={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}</select><small>{count} {countLabel}</small></div>{footer}</article>; }
function Empty({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) { return <div className="empty-state">{icon}<strong>{title}</strong><span>{text}</span></div>; }
function normalizeColor(value: string) { return /^#[0-9a-f]{6}$/i.test(value) ? value : "#e8eef7"; }

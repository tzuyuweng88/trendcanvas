import { useEffect, useMemo, useState, type MouseEvent } from "react";
import ReactFlow, { Background, Controls, Handle, MarkerType, MiniMap, Position, type Edge, type Node, type NodeProps } from "reactflow";
import "reactflow/dist/style.css";
import { ArrowRight, ChevronDown, FileText, Lightbulb, Plus, Sparkles } from "lucide-react";
import { ExpandableText } from "./ExpandableText";
import { linkObservationToTrend, linkTrendToInsight, updateObservationMemo, updateTrendMemo } from "../domain/commands";
import { nextId, nowIso, recordBase } from "../domain/project";
import type { Contribution, Observation, Project, TheoreticalInsight } from "../types";

type Props = {
  project: Project;
  mode: "theory" | "compare";
  onRevealObservation: (documentId: string, observationId: string) => void;
  onUpdateProject: (update: (project: Project) => Project) => void;
  onSelectDocument: (id: string) => void;
};

type TheoryNodeLevel = "quote" | "observation" | "trend" | "insight" | "contribution";
type TheoryEntity =
  | { id: string; level: "observation"; title: string; observationId: string }
  | { id: string; level: "trend"; title: string; trendId: string }
  | { id: string; level: "insight"; title: string; insightId: string }
  | { id: string; level: "contribution"; title: string; contributionId: string };

type TheoryNodeData = {
  level: TheoryNodeLevel;
  title: string;
  subtitle?: string;
  expanded: boolean;
  emptyMessage?: string;
  preview?: { primary: string; secondary?: string };
  evidenceCount?: number;
  onToggle: (id: string) => void;
  onViewEvidence: (entity: TheoryEntity) => void;
};

const NODE_WIDTH: Record<TheoryNodeLevel, number> = {
  quote: 180,
  observation: 230,
  trend: 260,
  insight: 245,
  contribution: 240,
};

const nodeTypes = { theory: TheoryNodeCard };

export function ThinkingCanvas({ project, mode, onRevealObservation, onUpdateProject, onSelectDocument }: Props) {
  return mode === "compare"
    ? <CompareView project={project} onSelectDocument={onSelectDocument} />
    : <TheoryMap project={project} onRevealObservation={onRevealObservation} onUpdateProject={onUpdateProject} />;
}

function TheoryMap({ project, onRevealObservation, onUpdateProject }: Pick<Props, "project" | "onRevealObservation" | "onUpdateProject">) {
  const [creator, setCreator] = useState<"insight" | "contribution" | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [selectedEntity, setSelectedEntity] = useState<TheoryEntity | null>(null);
  const graph = useMemo(() => buildTheoryGraph(
    project,
    expandedIds,
    (id) => setExpandedIds((current) => ({ ...current, [id]: !current[id] })),
    setSelectedEntity,
  ), [project, expandedIds]);
  const hasTrends = project.trends.filter((item) => !item.archivedAt).length > 0;
  const selectedDetail = selectedEntity ? getTheoryDetail(project, selectedEntity) : null;

  useEffect(() => {
    if (!selectedEntity) return;
    const stillExists = selectedEntity.level === "observation"
      ? project.observations.some((item) => item.id === selectedEntity.observationId)
      : selectedEntity.level === "trend"
        ? project.trends.some((item) => item.id === selectedEntity.trendId)
        : selectedEntity.level === "insight"
          ? project.insights.some((item) => item.id === selectedEntity.insightId)
          : project.contributions.some((item) => item.id === selectedEntity.contributionId);
    if (!stillExists) setSelectedEntity(null);
  }, [project, selectedEntity]);

  function saveNodePosition(node: Node) {
    onUpdateProject((current) => ({
      ...current,
      canvas: {
        ...current.canvas,
        nodes: {
          ...current.canvas.nodes,
          [node.id]: node.position,
        },
      },
    }));
  }

  function handleDragStop(_: unknown, node: Node) {
    saveNodePosition(node);
    const relation = detectDropRelation(project, graph.nodes, node);
    if (!relation) return;
    if (relation.kind === "observation-to-trend") {
      const observation = project.observations.find((item) => item.id === relation.sourceId);
      const trend = project.trends.find((item) => item.id === relation.targetId);
      if (!observation || !trend) return;
      if (window.confirm(`Link this observation to this trend?\n\n${observation.note}\n→ ${trend.title}`)) {
        onUpdateProject((current) => linkObservationToTrend(current, observation.id, trend.id));
      }
      return;
    }
    if (relation.kind === "unlink-observation") {
      const observation = project.observations.find((item) => item.id === relation.sourceId);
      const trend = project.trends.find((item) => item.id === relation.targetId);
      if (!observation || !trend) return;
      if (window.confirm(`Unlink this observation from this trend?\n\n${observation.note}\n× ${trend.title}`)) {
        onUpdateProject((current) => linkObservationToTrend(current, observation.id, ""));
      }
      return;
    }
    if (relation.kind === "trend-to-insight") {
      const trend = project.trends.find((item) => item.id === relation.sourceId);
      const insight = project.insights.find((item) => item.id === relation.targetId);
      if (!trend || !insight) return;
      if (window.confirm(`Use this trend as evidence for this insight?\n\n${trend.title}\n→ ${insight.title}`)) {
        onUpdateProject((current) => linkTrendToInsight(current, trend.id, insight.id));
      }
    }
  }

  return <div className={`theory-layout ${selectedDetail ? "drawer-open" : ""}`}>
    <div className="theory-canvas">
      {!hasTrends ? <div className="empty-state large"><strong>Create trends by linking observations from transcript highlights.</strong><span>The Theory Map becomes useful once observations are grouped into trends.</span></div> : <ReactFlow
        fitView
        minZoom={0.3}
        maxZoom={1.5}
        nodes={graph.nodes}
        edges={graph.edges}
        nodeTypes={nodeTypes}
        onNodeClick={(_, node) => setSelectedEntity(node.data.entity)}
        onNodeDragStop={handleDragStop}
      >
        <Background gap={20} size={1} color="#e5e5e5" />
        <MiniMap pannable zoomable />
        <Controls showInteractive={false} />
      </ReactFlow>}
    </div>
    <aside className="canvas-inspector evidence-drawer">
      {selectedDetail && selectedEntity ? <><TheoryMemoEditor entity={selectedEntity} project={project} onUpdateProject={onUpdateProject} />{renderTheoryDetail(selectedDetail, onRevealObservation)}</> : <>
        <div><h3>Evidence Drawer</h3><p>Click a trend, observation, insight, or contribution node to inspect the evidence behind it.</p></div>
        <div className="canvas-actions"><button onClick={() => setCreator("insight")}><Sparkles size={15} />New insight</button><button onClick={() => setCreator("contribution")}><Lightbulb size={15} />New contribution</button></div>
        <div className="evidence-summary"><span>{project.observations.filter((item) => item.trendIds.length).length}<small>Linked observations</small></span><ArrowRight size={14} /><span>{project.trends.filter((item) => !item.archivedAt).length}<small>Trends</small></span><ArrowRight size={14} /><span>{project.insights.length}<small>Insights</small></span><ArrowRight size={14} /><span>{project.contributions.length}<small>Contributions</small></span></div>
      </>}
    </aside>
    {creator ? <TheoryCreator kind={creator} project={project} onClose={() => setCreator(null)} onUpdateProject={onUpdateProject} /> : null}
  </div>;
}

function TheoryMemoEditor({ entity, project, onUpdateProject }: { entity: TheoryEntity; project: Project; onUpdateProject: Props["onUpdateProject"] }) {
  if (entity.level === "trend") {
    const trend = project.trends.find((item) => item.id === entity.trendId);
    if (!trend) return null;
    return <label className="memo-field drawer-memo"><span>Trend memo</span><small>Explain why this trend matters for your argument.</small><textarea value={trend.description} onChange={(event) => onUpdateProject((current) => updateTrendMemo(current, trend.id, event.target.value))} placeholder="This trend may support a CHI finding about invisible anticipatory care work." rows={4} /></label>;
  }
  if (entity.level === "observation") {
    const observation = project.observations.find((item) => item.id === entity.observationId);
    if (!observation) return null;
    return <label className="memo-field drawer-memo"><span>Observation memo</span><small>A specific analytic note connected to this quote.</small><textarea value={observation.note} onChange={(event) => onUpdateProject((current) => updateObservationMemo(current, observation.id, event.target.value))} placeholder="This quote shows how artifacts help people recover context." rows={4} /></label>;
  }
  return null;
}

function TheoryCreator({ kind, project, onClose, onUpdateProject }: { kind: "insight" | "contribution"; project: Project; onClose: () => void; onUpdateProject: Props["onUpdateProject"] }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [linkedIds, setLinkedIds] = useState<string[]>([]);
  function save() {
    if (!title.trim()) return;
    const at = nowIso();
    if (kind === "insight") {
      const supporting = project.trends.filter((item) => linkedIds.includes(item.id)).flatMap((item) => item.observationIds);
      const item: TheoreticalInsight = { ...recordBase(nextId("I", project.insights), at), title: title.trim(), claim: title.trim(), rationale: body.trim(), trendIds: linkedIds, supportingObservationIds: [...new Set(supporting)], contradictingObservationIds: [], memoIds: [], confidence: "tentative" };
      onUpdateProject((current) => ({ ...current, insights: [...current.insights, item] }));
    } else {
      const evidence = project.insights.filter((item) => linkedIds.includes(item.id)).flatMap((item) => item.supportingObservationIds);
      const item: Contribution = { ...recordBase(nextId("C", project.contributions), at), title: title.trim(), statement: body.trim(), contributionType: "empirical", insightIds: linkedIds, evidenceObservationIds: [...new Set(evidence)] };
      onUpdateProject((current) => ({ ...current, contributions: [...current.contributions, item] }));
    }
    onClose();
  }
  const options = kind === "insight" ? project.trends.filter((item) => !item.archivedAt) : project.insights;
  return <div className="inline-creator"><div><strong>{kind === "insight" ? "New theoretical insight" : "New contribution"}</strong><button onClick={onClose}>×</button></div><input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder={kind === "insight" ? "State the theoretical claim" : "Name the contribution"} /><textarea rows={3} value={body} onChange={(event) => setBody(event.target.value)} placeholder={kind === "insight" ? "Explain the rationale and tensions…" : "Write a precise contribution statement…"} /><label>Connect {kind === "insight" ? "trends" : "insights"}<select multiple value={linkedIds} onChange={(event) => setLinkedIds(Array.from(event.target.selectedOptions, (option) => option.value))}>{options.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label><button className="primary-button" disabled={!title.trim()} onClick={save}><Plus size={14} />Create {kind}</button></div>;
}

function CompareView({ project, onSelectDocument }: Pick<Props, "project" | "onSelectDocument">) {
  const dimensions = project.trends.length ? project.trends : project.patterns;
  return <div className="compare-view"><div className="compare-heading"><div><h3>Compare evidence across participants</h3><p>Cells show linked observations. Empty cells make missing evidence visible.</p></div></div>{project.documents.length === 0 || dimensions.length === 0 ? <div className="empty-state large"><strong>Comparison needs documents and trends</strong><span>Create observations and connect them to patterns or trends first.</span></div> : <div className="comparison-table" style={{ gridTemplateColumns: `220px repeat(${project.documents.length}, minmax(180px, 1fr))` }}><div className="comparison-corner">Analytical direction</div>{project.documents.map((document) => <button className="comparison-document" key={document.id} onClick={() => onSelectDocument(document.id)}>{document.participantLabel || document.title}<small>{document.title}</small></button>)}{dimensions.flatMap((dimension) => [<div className="comparison-label" key={`label-${dimension.id}`}><strong>{dimension.title}</strong><small>{dimension.status}</small></div>, ...project.documents.map((document) => { const observations = project.observations.filter((item) => item.documentId === document.id && ("trendIds" in item ? item.trendIds.includes(dimension.id) || item.patternIds.includes(dimension.id) : false)); return <div className={`comparison-cell ${observations.length ? "has-evidence" : ""}`} key={`${dimension.id}-${document.id}`}>{observations.length ? observations.map((item) => <blockquote key={item.id}><ExpandableText buttonClassName="text-expand-button compact" className="comparison-quote" previewLength={90} text={`“${item.quote}”`} /><small>{item.id}</small></blockquote>) : <span>No linked evidence</span>}</div>; })])}</div>}</div>;
}

function buildTheoryGraph(project: Project, expandedIds: Record<string, boolean>, onToggle: (id: string) => void, onViewEvidence: (entity: TheoryEntity) => void): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const linkedObservations = project.observations.filter((observation) => observation.trendIds.length > 0);
  const activeTrends = project.trends.filter((trend) => !trend.archivedAt);
  const columns = [
    { items: linkedObservations, level: "observation" as const, x: 30 },
    { items: activeTrends, level: "trend" as const, x: 340 },
    { items: project.insights, level: "insight" as const, x: 680 },
    { items: project.contributions, level: "contribution" as const, x: 980 },
  ];

  columns.forEach(({ items, level, x }) => {
    items.forEach((item, index) => {
      const id = item.id;
      const expanded = !!expandedIds[id];
      nodes.push({
        id,
        type: "theory",
        position: project.canvas.nodes[id] || { x, y: 35 + index * 165 },
        data: {
          level,
          title: "title" in item ? item.title : item.note || item.quote || item.id,
          subtitle: getNodeSubtitle(project, item),
          expanded,
          preview: getNodePreview(project, item),
          evidenceCount: getNodeEvidenceCount(project, item),
          emptyMessage: getNodeEmptyMessage(level),
          onToggle,
          onViewEvidence,
          entity: getEntity(item, level),
        },
      } as Node);
    });
  });

  linkedObservations.forEach((observation) => observation.trendIds.forEach((trendId) => edges.push(edge(`observation-trend-${observation.id}-${trendId}`, observation.id, trendId))));
  project.insights.forEach((insight) => insight.trendIds.forEach((trendId) => edges.push(edge(`${trendId}-${insight.id}`, trendId, insight.id))));
  project.contributions.forEach((contribution) => contribution.insightIds.forEach((insightId) => edges.push(edge(`${insightId}-${contribution.id}`, insightId, contribution.id))));
  return { nodes, edges: dedupeEdges(edges) };
}

function TheoryNodeCard({ id, data }: NodeProps<TheoryNodeData & { entity: TheoryEntity }>) {
  const canViewEvidence = data.level === "trend" || data.level === "observation";
  function toggleNode(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    data.onToggle(id);
  }
  function viewEvidence(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    data.onViewEvidence(data.entity);
  }

  return <div className={`theory-node-card ${data.level} ${data.expanded ? "expanded" : ""}`}>
    <Handle className="theory-handle" position={Position.Left} type="target" />
    <button className="node-toggle nodrag" onClick={toggleNode} title={data.expanded ? "Collapse node" : "Expand node"}>
      <ChevronDown size={14} className={data.expanded ? "" : "rotate-180"} />
    </button>
    <small>{data.level}</small>
    <strong title={data.title}>{data.title}</strong>
    {data.subtitle ? <span title={data.subtitle}>{data.subtitle}</span> : null}
    {data.expanded ? <div className="node-preview">
      {data.preview ? <>
        <ExpandableText buttonClassName="text-expand-button compact" className="node-preview-text" previewLength={110} text={data.preview.primary} />
        {data.preview.secondary ? <ExpandableText buttonClassName="text-expand-button compact" className="node-preview-meta" previewLength={130} text={data.preview.secondary} /> : null}
      </> : <em>{data.emptyMessage}</em>}
    </div> : null}
    {canViewEvidence ? <div className="node-actions">
      <button className="node-evidence-button nodrag" onClick={viewEvidence}>View evidence{data.evidenceCount ? ` (${data.evidenceCount})` : ""}</button>
    </div> : null}
    <Handle className="theory-handle" position={Position.Right} type="source" />
  </div>;
}

function renderTheoryDetail(detail: TheoryDetail, onRevealObservation: Props["onRevealObservation"]) {
  return <>
    <div className="detail-heading">
      <small>{detail.level}</small>
      <h3>{detail.title}</h3>
      {detail.description ? <p>{detail.description}</p> : null}
    </div>
    {detail.sections.map((section) => <section className="detail-section" key={section.title}>
      <div className="detail-section-heading">
        <strong>{section.title}</strong>
        {section.helper ? <span>{section.helper}</span> : null}
      </div>
      {section.items.length ? section.items.map((item) => <details className="detail-item" key={item.id} open={item.openByDefault}>
        <summary>{item.summary}</summary>
        {item.quote ? <blockquote>{item.quote}</blockquote> : <p className="empty-inline">{item.emptyQuoteMessage || "This observation is not linked to a source quote."}</p>}
        {item.meta.map((line, index) => <p className="detail-meta" key={`${item.id}-${index}`}>{line}</p>)}
        {item.openAction ? <button className="secondary-button compact" onClick={() => onRevealObservation(item.openAction!.documentId, item.openAction!.observationId)}><FileText size={13} />Open in transcript</button> : null}
      </details>) : <div className="empty-inline">{section.emptyMessage}</div>}
    </section>)}
  </>;
}

type TheoryDetail = {
  level: string;
  title: string;
  description?: string;
  sections: Array<{
    title: string;
    helper?: string;
    emptyMessage: string;
    items: Array<{
      id: string;
      summary: string;
      quote?: string;
      emptyQuoteMessage?: string;
      meta: string[];
      openByDefault?: boolean;
      openAction?: { documentId: string; observationId: string };
    }>;
  }>;
};

function getTheoryDetail(project: Project, entity: TheoryEntity): TheoryDetail {
  if (entity.level === "trend") {
    const trend = project.trends.find((item) => item.id === entity.trendId)!;
    const observations = project.observations.filter((item) => item.trendIds.includes(trend.id));
    return {
      level: "Trend",
      title: trend.title,
      description: trend.description || "A larger pattern that connects multiple observations.",
      sections: [{
        title: "Linked observations",
        helper: "Supporting evidence and exact quotes",
        emptyMessage: "This trend has no linked evidence yet.",
        items: observations.map((observation) => observationDetailItem(project, observation)),
      }],
    };
  }
  if (entity.level === "observation") {
    const observation = project.observations.find((item) => item.id === entity.observationId)!;
    const trend = project.trends.find((item) => item.id === observation.trendIds[0]);
    return {
      level: "Observation",
      title: observation.note || observation.id,
      description: "A specific analytic note connected to a quote.",
      sections: [{
        title: "Source evidence",
        emptyMessage: "This observation is not linked to a source quote.",
        items: [{
          ...observationDetailItem(project, observation),
          meta: [
            ...(trend ? [`Linked trend: ${trend.title}`] : ["Linked trend: none"]),
            ...observationDetailItem(project, observation).meta,
          ],
        }],
      }],
    };
  }
  if (entity.level === "insight") {
    const insight = project.insights.find((item) => item.id === entity.insightId)!;
    const trends = project.trends.filter((item) => insight.trendIds.includes(item.id));
    return {
      level: "Insight",
      title: insight.title,
      description: insight.rationale,
      sections: [{
        title: "Supporting trends",
        emptyMessage: "This insight has no linked trends yet.",
        items: trends.map((trend) => ({
          id: trend.id,
          summary: trend.title,
          quote: trend.description || undefined,
          meta: [`${trend.observationIds.length} linked observations`],
        })),
      }],
    };
  }
  const contribution = project.contributions.find((item) => item.id === entity.contributionId)!;
  const insights = project.insights.filter((item) => contribution.insightIds.includes(item.id));
  return {
    level: "Contribution",
    title: contribution.title,
    description: contribution.statement,
    sections: [{
      title: "Supporting insights",
      emptyMessage: "This contribution has no linked insights yet.",
      items: insights.map((insight) => ({
        id: insight.id,
        summary: insight.title,
        quote: insight.rationale || undefined,
        meta: [`${insight.supportingObservationIds.length} supporting observations`],
      })),
    }],
  };
}

function observationDetailItem(project: Project, observation: Observation) {
  const document = project.documents.find((item) => item.id === observation.documentId);
  const tags = project.tags.filter((item) => observation.tagIds.includes(item.id)).map((item) => item.name);
  return {
    id: observation.id,
    summary: observation.note || observation.id,
    quote: observation.quote || undefined,
    emptyQuoteMessage: "This observation is not linked to a source quote.",
    meta: [
      `Participant/document ID: ${document?.participantLabel || document?.id || observation.documentId}`,
      `Source transcript: ${document?.title || observation.documentId}`,
      `Tags: ${tags.length ? tags.join(", ") : "No tags"}`,
      `Memo: ${observation.note || "No memo"}`,
    ],
    openByDefault: false,
    openAction: { documentId: observation.documentId, observationId: observation.id },
  };
}

function getNodeSubtitle(project: Project, item: Observation | Project["trends"][number] | Project["insights"][number] | Project["contributions"][number]) {
  if ("quote" in item) return item.quote ? truncate(item.quote, 72) : "No source quote";
  if ("observationIds" in item) return `${item.observationIds.length} linked observations`;
  if ("supportingObservationIds" in item) return `${item.supportingObservationIds.length} supporting observations`;
  return `${item.evidenceObservationIds.length} evidence links`;
}

function getNodePreview(project: Project, item: Observation | Project["trends"][number] | Project["insights"][number] | Project["contributions"][number]) {
  if ("quote" in item) {
    const document = project.documents.find((doc) => doc.id === item.documentId);
    const trend = project.trends.find((trendItem) => trendItem.id === item.trendIds[0]);
    return {
      primary: item.note || "No memo yet.",
      secondary: item.quote ? `Quote: ${item.quote}${document ? ` · ${document.participantLabel || document.title}` : ""}` : trend?.title || "This observation is not linked to a source quote.",
    };
  }
  if ("observationIds" in item) {
    const observations = project.observations.filter((observation) => item.observationIds.includes(observation.id));
    const firstObservation = observations[0];
    return firstObservation ? {
      primary: `${observations.length} linked observation${observations.length === 1 ? "" : "s"}.`,
      secondary: firstObservation.quote ? `Example quote: ${firstObservation.quote}` : firstObservation.note || "This trend has no linked evidence yet.",
    } : {
      primary: "This trend has no linked evidence yet.",
      secondary: "Drag observations into this trend or link them from the notebook.",
    };
  }
  if ("supportingObservationIds" in item) {
    const trends = project.trends.filter((trend) => item.trendIds.includes(trend.id));
    return trends[0] ? {
      primary: `${trends.length} supporting trend${trends.length === 1 ? "" : "s"}.`,
      secondary: trends[0].title,
    } : undefined;
  }
  const insights = project.insights.filter((insight) => item.insightIds.includes(insight.id));
  return insights[0] ? {
    primary: `${insights.length} supporting insight${insights.length === 1 ? "" : "s"}.`,
    secondary: insights[0].title,
  } : undefined;
}

function getNodeEvidenceCount(project: Project, item: Observation | Project["trends"][number] | Project["insights"][number] | Project["contributions"][number]) {
  if ("quote" in item) return item.quote ? 1 : 0;
  if ("observationIds" in item) return project.observations.filter((observation) => item.observationIds.includes(observation.id)).length;
  if ("supportingObservationIds" in item) return item.supportingObservationIds.length;
  return item.evidenceObservationIds.length;
}

function getNodeEmptyMessage(level: TheoryNodeLevel) {
  if (level === "trend") return "This trend has no linked evidence yet.";
  if (level === "observation") return "This observation is not linked to a source quote.";
  if (level === "insight") return "No supporting trends yet.";
  if (level === "contribution") return "No supporting insights yet.";
  return "No connected evidence yet.";
}

function getEntity(item: Observation | Project["trends"][number] | Project["insights"][number] | Project["contributions"][number], level: TheoryEntity["level"]): TheoryEntity {
  if (level === "observation") return { id: item.id, level, title: "note" in item ? item.note : item.id, observationId: item.id };
  if (level === "trend") return { id: item.id, level, title: "title" in item ? item.title : item.id, trendId: item.id };
  if (level === "insight") return { id: item.id, level, title: "title" in item ? item.title : item.id, insightId: item.id };
  return { id: item.id, level, title: "title" in item ? item.title : item.id, contributionId: item.id };
}

function detectDropRelation(project: Project, nodes: Node[], movedNode: Node): null | { kind: "observation-to-trend" | "unlink-observation" | "trend-to-insight"; sourceId: string; targetId: string } {
  const movedLevel = movedNode.data?.level as TheoryNodeLevel | undefined;
  if (!movedLevel) return null;
  const target = nodes.find((candidate) => candidate.id !== movedNode.id && overlaps(candidate, movedNode));
  if (movedLevel === "observation") {
    const observation = project.observations.find((item) => item.id === movedNode.id);
    if (!observation) return null;
    if (target && target.data?.level === "trend" && observation.trendIds[0] !== target.id) {
      return { kind: "observation-to-trend", sourceId: movedNode.id, targetId: target.id };
    }
    const currentTrendId = observation.trendIds[0];
    if (currentTrendId) {
      const trendNode = nodes.find((item) => item.id === currentTrendId);
      if (trendNode && distance(trendNode.position, movedNode.position) > 360 && !target) {
        return { kind: "unlink-observation", sourceId: movedNode.id, targetId: currentTrendId };
      }
    }
  }
  if (movedLevel === "trend" && target?.data?.level === "insight") {
    return { kind: "trend-to-insight", sourceId: movedNode.id, targetId: target.id };
  }
  return null;
}

function overlaps(a: Node, b: Node) {
  const aWidth = NODE_WIDTH[a.data?.level as TheoryNodeLevel] || 230;
  const bWidth = NODE_WIDTH[b.data?.level as TheoryNodeLevel] || 230;
  const aHeight = a.data?.expanded ? 155 : 108;
  const bHeight = b.data?.expanded ? 155 : 108;
  return Math.abs(a.position.x - b.position.x) < (aWidth + bWidth) / 2 - 40 && Math.abs(a.position.y - b.position.y) < (aHeight + bHeight) / 2 - 20;
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function edge(id: string, source: string, target: string): Edge {
  return { id, source, target, type: "smoothstep", markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: "#737373" }, style: { stroke: "#a3a3a3", strokeWidth: 1.4 } };
}

function dedupeEdges(edges: Edge[]): Edge[] {
  return [...new Map(edges.map((item) => [`${item.source}-${item.target}`, item])).values()];
}

function truncate(value: string, length: number) {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}

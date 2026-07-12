import type { AnnotationColor, Project } from "../types";
import { hashContent, nextId, nowIso, recordBase, slug } from "./project";

type ObservationInput = { documentId: string; startOffset: number; endOffset: number; quote: string; note: string; author: string; color: AnnotationColor; tagNames: string[]; trendIds: string[]; newTrendTitle?: string };
type DeleteDocumentMode = "keep-observations" | "delete-linked";
type DeleteTrendMode = "unlink-observations";

export function createObservationFromSelection(project: Project, input: ObservationInput): Project {
  const at = nowIso();
  const document = project.documents.find((item) => item.id === input.documentId);
  if (!document) throw new Error("Document not found.");
  const observationId = nextId("A", project.observations);
  const annotationId = nextId("ANN", project.annotations);
  const tags = [...project.tags];
  const tagIds: string[] = [];
  input.tagNames.map((name) => name.trim()).filter(Boolean).forEach((name) => {
    let tag = tags.find((item) => item.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    if (!tag) {
      tag = { ...recordBase(`TAG-${slug(name) || tags.length + 1}`, at), name, color: "#e8eef7" };
      tags.push(tag);
    }
    if (!tagIds.includes(tag.id)) tagIds.push(tag.id);
  });
  const annotation = {
    ...recordBase(annotationId, at), documentId: input.documentId, startOffset: input.startOffset, endOffset: input.endOffset,
    exactText: input.quote, prefix: document.content.slice(Math.max(0, input.startOffset - 32), input.startOffset),
    suffix: document.content.slice(input.endOffset, input.endOffset + 32), color: input.color, observationId, anchorStatus: "anchored" as const,
  };
  const observation = {
    ...recordBase(observationId, at), documentId: input.documentId, annotationId, quote: input.quote, note: input.note,
    author: input.author, tagIds, patternIds: [], trendIds: input.trendIds, memoIds: [],
  };
  const nextTrends = [...project.trends];
  const trendIds = [...input.trendIds];
  const newTrendTitle = input.newTrendTitle?.trim();
  if (newTrendTitle) {
    const existing = nextTrends.find((trend) => trend.title.toLocaleLowerCase() === newTrendTitle.toLocaleLowerCase());
    if (existing) {
      if (!trendIds.includes(existing.id)) trendIds.push(existing.id);
    } else {
      const trendId = nextId("T", nextTrends);
      nextTrends.push({
        ...recordBase(trendId, at),
        title: newTrendTitle,
        description: "",
        patternIds: [],
        observationIds: [observationId],
        memoIds: [],
        status: "emerging",
      });
      trendIds.push(trendId);
    }
  }
  observation.trendIds = trendIds;
  return {
    ...project,
    updatedAt: at,
    tags,
    annotations: [...project.annotations, annotation],
    observations: [...project.observations, observation],
    trends: nextTrends.map((trend) => trendIds.includes(trend.id) ? { ...trend, observationIds: [...new Set([...trend.observationIds, observationId])], updatedAt: at } : trend),
  };
}

export function promoteTrendToInsight(project: Project, trendId: string, title: string, rationale: string): Project {
  const trend = project.trends.find((item) => item.id === trendId);
  if (!trend) throw new Error("Trend not found.");
  const at = nowIso();
  return { ...project, updatedAt: at, insights: [...project.insights, { ...recordBase(nextId("I", project.insights), at), title, claim: title, rationale, trendIds: [trendId], supportingObservationIds: [...trend.observationIds], contradictingObservationIds: [], memoIds: [], confidence: "tentative" }] };
}

export function updateDocumentContent(project: Project, documentId: string, content: string): Project {
  const document = project.documents.find((item) => item.id === documentId);
  if (!document) throw new Error("Document not found.");
  const at = nowIso();
  return {
    ...project,
    updatedAt: at,
    documents: project.documents.map((item) => item.id === documentId ? { ...item, content, contentHash: hashContent(content), updatedAt: at } : item),
    annotations: project.annotations.map((annotation) => {
      if (annotation.documentId !== documentId) return annotation;
      const matches = findAll(content, annotation.exactText);
      if (matches.length !== 1) return { ...annotation, anchorStatus: "unresolved" as const, updatedAt: at };
      const startOffset = matches[0];
      const endOffset = startOffset + annotation.exactText.length;
      return {
        ...annotation,
        startOffset,
        endOffset,
        prefix: content.slice(Math.max(0, startOffset - 32), startOffset),
        suffix: content.slice(endOffset, endOffset + 32),
        anchorStatus: "anchored" as const,
        updatedAt: at,
      };
    }),
  };
}

export function deleteDocument(project: Project, documentId: string, mode: DeleteDocumentMode): Project {
  const at = nowIso();
  const linkedAnnotationIds = new Set(project.annotations.filter((annotation) => annotation.documentId === documentId).map((annotation) => annotation.id));
  const linkedObservationIds = new Set(project.observations.filter((observation) => observation.documentId === documentId).map((observation) => observation.id));

  const documents = project.documents.filter((document) => document.id !== documentId);
  const annotations = project.annotations.filter((annotation) => annotation.documentId !== documentId);

  if (mode === "keep-observations") {
    return {
      ...project,
      updatedAt: at,
      documents,
      annotations,
    };
  }

  return {
    ...project,
    updatedAt: at,
    documents,
    annotations,
    observations: project.observations.filter((observation) => !linkedObservationIds.has(observation.id)),
    patterns: project.patterns.map((pattern) => ({ ...pattern, observationIds: pattern.observationIds.filter((id) => !linkedObservationIds.has(id)), updatedAt: at })),
    trends: project.trends.map((trend) => ({ ...trend, observationIds: trend.observationIds.filter((id) => !linkedObservationIds.has(id)), updatedAt: at })),
    memos: project.memos.map((memo) => ({ ...memo, linkedEntityIds: memo.linkedEntityIds.filter((id) => !linkedObservationIds.has(id) && !linkedAnnotationIds.has(id)), updatedAt: at })),
    insights: project.insights.map((insight) => ({
      ...insight,
      supportingObservationIds: insight.supportingObservationIds.filter((id) => !linkedObservationIds.has(id)),
      contradictingObservationIds: insight.contradictingObservationIds.filter((id) => !linkedObservationIds.has(id)),
      updatedAt: at,
    })),
    contributions: project.contributions.map((contribution) => ({ ...contribution, evidenceObservationIds: contribution.evidenceObservationIds.filter((id) => !linkedObservationIds.has(id)), updatedAt: at })),
    links: project.links.filter((link) => !linkedObservationIds.has(link.sourceId) && !linkedObservationIds.has(link.targetId)),
    canvas: { ...project.canvas, nodes: Object.fromEntries(Object.entries(project.canvas.nodes).filter(([id]) => !linkedObservationIds.has(id))) },
  };
}

export function archiveDocument(project: Project, documentId: string): Project {
  const at = nowIso();
  return {
    ...project,
    updatedAt: at,
    documents: project.documents.map((document) => document.id === documentId ? { ...document, metadata: { ...document.metadata, _archivedAt: at }, updatedAt: at } : document),
  };
}

export function restoreDocument(project: Project, documentId: string): Project {
  const at = nowIso();
  return {
    ...project,
    updatedAt: at,
    documents: project.documents.map((document) => {
      if (document.id !== documentId) return document;
      const { _archivedAt: _ignored, ...metadata } = document.metadata;
      return { ...document, metadata, updatedAt: at };
    }),
  };
}

export function renameProject(project: Project, name: string): Project {
  const value = name.trim();
  if (!value || value === project.name) return project;
  const at = nowIso();
  return { ...project, name: value, updatedAt: at };
}

export function createTrend(project: Project, title: string): Project {
  const value = title.trim();
  if (!value) return project;
  if (project.trends.some((trend) => trend.title.toLocaleLowerCase() === value.toLocaleLowerCase())) return project;
  const at = nowIso();
  return {
    ...project,
    updatedAt: at,
    trends: [...project.trends, { ...recordBase(nextId("T", project.trends), at), title: value, description: "", patternIds: [], observationIds: [], memoIds: [], status: "emerging" }],
  };
}

export function linkObservationToTrend(project: Project, observationId: string, trendId: string): Project {
  const at = nowIso();
  return {
    ...project,
    updatedAt: at,
    observations: project.observations.map((observation) => observation.id === observationId ? { ...observation, trendIds: trendId ? [trendId] : [], updatedAt: at } : observation),
    trends: project.trends.map((trend) => ({
      ...trend,
      observationIds: trend.id === trendId
        ? [...new Set([...trend.observationIds, observationId])]
        : trend.observationIds.filter((id) => id !== observationId),
      updatedAt: at,
    })),
  };
}

export function linkTrendToInsight(project: Project, trendId: string, insightId: string): Project {
  const at = nowIso();
  const trend = project.trends.find((item) => item.id === trendId);
  if (!trend) return project;
  return {
    ...project,
    updatedAt: at,
    insights: project.insights.map((insight) => insight.id === insightId ? {
      ...insight,
      trendIds: [...new Set([...insight.trendIds, trendId])],
      supportingObservationIds: [...new Set([...insight.supportingObservationIds, ...trend.observationIds])],
      updatedAt: at,
    } : insight),
  };
}

export function archiveTrend(project: Project, trendId: string): Project {
  const at = nowIso();
  return {
    ...project,
    updatedAt: at,
    trends: project.trends.map((trend) => trend.id === trendId ? { ...trend, archivedAt: at, updatedAt: at } : trend),
  };
}

export function restoreTrend(project: Project, trendId: string): Project {
  const at = nowIso();
  return {
    ...project,
    updatedAt: at,
    trends: project.trends.map((trend) => {
      if (trend.id !== trendId) return trend;
      const { archivedAt: _ignored, ...rest } = trend;
      return { ...rest, updatedAt: at };
    }),
  };
}

export function deleteTrend(project: Project, trendId: string, _mode: DeleteTrendMode = "unlink-observations"): Project {
  const at = nowIso();
  return {
    ...project,
    updatedAt: at,
    trends: project.trends.filter((trend) => trend.id !== trendId),
    observations: project.observations.map((observation) => ({
      ...observation,
      trendIds: observation.trendIds.filter((id) => id !== trendId),
      updatedAt: observation.trendIds.includes(trendId) ? at : observation.updatedAt,
    })),
    insights: project.insights.map((insight) => ({ ...insight, trendIds: insight.trendIds.filter((id) => id !== trendId), updatedAt: at })),
    memos: project.memos.map((memo) => ({ ...memo, linkedEntityIds: memo.linkedEntityIds.filter((id) => id !== trendId), updatedAt: at })),
    links: project.links.filter((link) => link.sourceId !== trendId && link.targetId !== trendId),
    canvas: { ...project.canvas, nodes: Object.fromEntries(Object.entries(project.canvas.nodes).filter(([id]) => id !== trendId)) },
  };
}

export function renameTag(project: Project, tagId: string, value: string): Project {
  const nextName = value.trim();
  if (!nextName) return project;
  const at = nowIso();
  return {
    ...project,
    updatedAt: at,
    tags: project.tags.map((tag) => tag.id === tagId ? { ...tag, name: nextName, updatedAt: at } : tag),
  };
}

export function deleteTag(project: Project, tagId: string): Project {
  const at = nowIso();
  return {
    ...project,
    updatedAt: at,
    tags: project.tags.filter((tag) => tag.id !== tagId),
    observations: project.observations.map((observation) => ({
      ...observation,
      tagIds: observation.tagIds.filter((id) => id !== tagId),
      updatedAt: observation.tagIds.includes(tagId) ? at : observation.updatedAt,
    })),
  };
}

export function mergeTags(project: Project, sourceTagId: string, targetTagId: string): Project {
  if (!sourceTagId || !targetTagId || sourceTagId === targetTagId) return project;
  const at = nowIso();
  return {
    ...project,
    updatedAt: at,
    tags: project.tags.filter((tag) => tag.id !== sourceTagId),
    observations: project.observations.map((observation) => {
      if (!observation.tagIds.includes(sourceTagId)) return observation;
      return {
        ...observation,
        tagIds: [...new Set(observation.tagIds.map((id) => id === sourceTagId ? targetTagId : id))],
        updatedAt: at,
      };
    }),
  };
}

function findAll(content: string, exactText: string): number[] {
  if (!exactText) return [];
  const matches: number[] = [];
  let cursor = content.indexOf(exactText);
  while (cursor !== -1) {
    matches.push(cursor);
    cursor = content.indexOf(exactText, cursor + exactText.length);
  }
  return matches;
}

import type { Annotation, LegacyProjectState, Project, Tag, Trend } from "../types";
import { createEmptyProject, hashContent, recordBase, slug } from "./project";

const TAG_COLORS = ["#e8eef7", "#edf3ea", "#f5eee2", "#f1e9ef", "#e8f2f1"];

export function migrateLegacyProject(legacy: LegacyProjectState): Project {
  const createdAt = legacy.observations[0]?.createdAt || new Date().toISOString();
  const project = createEmptyProject(legacy.name, createdAt);
  project.documents = legacy.transcripts.map((transcript) => ({
    ...recordBase(transcript.id, createdAt), filename: transcript.filename, title: transcript.title,
    kind: "interview", participantId: inferParticipant(transcript.filename), participantLabel: inferParticipant(transcript.filename),
    metadata: {}, content: transcript.content, contentHash: hashContent(transcript.content),
  }));

  const tagByName = new Map<string, Tag>();
  const trendByName = new Map<string, Trend>();
  legacy.observations.forEach((legacyObservation) => {
    const document = project.documents.find((item) => item.id === legacyObservation.transcriptId);
    const tagIds = legacyObservation.tags.map((name) => {
      const key = name.trim().toLocaleLowerCase();
      if (!tagByName.has(key)) {
        const tag: Tag = { ...recordBase(`TAG-${slug(name) || tagByName.size + 1}`, legacyObservation.createdAt), name: name.trim(), color: TAG_COLORS[tagByName.size % TAG_COLORS.length] };
        tagByName.set(key, tag);
      }
      return tagByName.get(key)!.id;
    });
    const trendIds: string[] = [];
    if (legacyObservation.trend?.trim()) {
      const key = legacyObservation.trend.trim().toLocaleLowerCase();
      if (!trendByName.has(key)) {
        trendByName.set(key, { ...recordBase(`T${String(trendByName.size + 1).padStart(4, "0")}`, legacyObservation.createdAt), title: legacyObservation.trend.trim(), description: "", patternIds: [], observationIds: [], memoIds: [], status: "emerging" });
      }
      const trend = trendByName.get(key)!;
      trend.observationIds.push(legacyObservation.id);
      trendIds.push(trend.id);
    }
    const annotation = anchorLegacyObservation(legacyObservation.transcriptId, document?.content || "", legacyObservation.id, legacyObservation.selectedText, legacyObservation.createdAt);
    project.annotations.push(annotation);
    project.observations.push({
      ...recordBase(legacyObservation.id, legacyObservation.createdAt), documentId: legacyObservation.transcriptId, annotationId: annotation.id,
      quote: legacyObservation.selectedText, note: legacyObservation.note, author: legacyObservation.author || "TY", tagIds: [...new Set(tagIds)], patternIds: [], trendIds, memoIds: [],
    });
  });
  project.tags = [...tagByName.values()];
  project.trends = [...trendByName.values()];
  project.updatedAt = new Date().toISOString();
  return project;
}

function anchorLegacyObservation(documentId: string, content: string, observationId: string, quote: string, at: string): Annotation {
  const startOffset = content.indexOf(quote);
  const anchored = startOffset >= 0;
  return {
    ...recordBase(`ANN-${observationId}`, at), documentId, startOffset, endOffset: anchored ? startOffset + quote.length : -1,
    exactText: quote, prefix: anchored ? content.slice(Math.max(0, startOffset - 32), startOffset) : "",
    suffix: anchored ? content.slice(startOffset + quote.length, startOffset + quote.length + 32) : "",
    color: "important", observationId, anchorStatus: anchored ? "anchored" : "unresolved",
  };
}

function inferParticipant(filename: string): string | undefined {
  return filename.match(/\bP\d+/i)?.[0]?.toUpperCase();
}

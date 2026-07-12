export type SchemaVersion = 3;
export type SaveState = "saved" | "saving" | "unsaved" | "error";
export type AnnotationColor = "important" | "question" | "contradiction" | "evidence";

export type BaseRecord = { schemaVersion: SchemaVersion; id: string; createdAt: string; updatedAt: string };

export type DocumentRecord = BaseRecord & {
  filename: string;
  title: string;
  kind: "interview" | "field-note" | "other";
  participantId?: string;
  participantLabel?: string;
  metadata: Record<string, string>;
  content: string;
  contentHash: string;
};

export type Annotation = BaseRecord & {
  documentId: string;
  startOffset: number;
  endOffset: number;
  exactText: string;
  prefix: string;
  suffix: string;
  color: AnnotationColor;
  observationId?: string;
  anchorStatus: "anchored" | "unresolved";
};

export type Observation = BaseRecord & {
  documentId: string;
  annotationId?: string;
  quote: string;
  note: string;
  author: string;
  tagIds: string[];
  patternIds: string[];
  trendIds: string[];
  memoIds: string[];
};

export type Tag = BaseRecord & { name: string; color: string; description?: string };
export type Pattern = BaseRecord & { title: string; description: string; observationIds: string[]; memoIds: string[]; status: "candidate" | "developing" | "stable" };
export type Trend = BaseRecord & { title: string; description: string; patternIds: string[]; observationIds: string[]; memoIds: string[]; status: "emerging" | "supported" | "contested"; archivedAt?: string };
export type Memo = BaseRecord & { title: string; body: string; memoType: "analytic" | "methodological" | "theoretical" | "reflexive"; author: string; linkedEntityIds: string[] };
export type TheoreticalInsight = BaseRecord & { title: string; claim: string; rationale: string; trendIds: string[]; supportingObservationIds: string[]; contradictingObservationIds: string[]; memoIds: string[]; confidence: "tentative" | "developing" | "well-supported" };
export type Contribution = BaseRecord & { title: string; statement: string; contributionType: "empirical" | "theoretical" | "design" | "methodological"; insightIds: string[]; evidenceObservationIds: string[] };
export type ResearchLink = { id: string; sourceId: string; targetId: string; relation: "supports" | "contradicts" | "extends" | "questions" | "groups" | "informs"; note?: string };
export type CanvasState = { nodes: Record<string, { x: number; y: number }>; links: ResearchLink[]; viewport?: { x: number; y: number; zoom: number } };

export type Project = {
  schemaVersion: SchemaVersion;
  id: string;
  name: string;
  defaultAuthor: string;
  createdAt: string;
  updatedAt: string;
  documents: DocumentRecord[];
  annotations: Annotation[];
  observations: Observation[];
  tags: Tag[];
  patterns: Pattern[];
  trends: Trend[];
  memos: Memo[];
  insights: TheoreticalInsight[];
  contributions: Contribution[];
  links: ResearchLink[];
  canvas: CanvasState;
};

export type LegacyTranscript = { id: string; filename: string; title: string; content: string; extension: ".md" | ".txt"; path: string };
export type LegacyObservation = { id: string; author: string; transcriptId: string; transcriptTitle: string; selectedText: string; note: string; tags: string[]; trend?: string; createdAt: string };
export type LegacyProjectState = { mode: "demo" | "folder"; name: string; transcripts: LegacyTranscript[]; observations: LegacyObservation[] };
export type ProjectMode = "browser" | "folder";
export type ResearchEntityKind = "document" | "annotation" | "observation" | "tag" | "pattern" | "trend" | "memo" | "insight" | "contribution";

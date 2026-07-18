import type { Project, Tag } from "../types";

export type TagUsageSummary = {
  observationCount: number;
  participantCount: number;
  linkedTrendCount: number;
  lastUsedAt?: string;
};

export type TagSuggestion = {
  tag: Tag;
  score: number;
  reason: string;
  summary: TagUsageSummary;
};

const STOPWORDS = new Set(["a", "an", "and", "for", "in", "of", "on", "or", "the", "to", "with"]);
const STRONG_TAG_MATCH_THRESHOLD = 0.72;

export function normalizeTagName(value: string): string {
  return value.toLocaleLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

export function normalizeTagToken(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith("ies") && token.length > 4) return `${token.slice(0, -3)}y`;
  if (token.endsWith("s") && !token.endsWith("ss") && token.length > 4) return token.slice(0, -1);
  return token;
}

export function tokenizeTagName(value: string): string[] {
  return [...new Set(
    normalizeTagName(value)
      .split(" ")
      .filter((token) => token.length > 1 && !STOPWORDS.has(token))
      .map(normalizeTagToken),
  )];
}

export function getParticipantCoverageForTag(project: Project, tagId: string): number {
  return new Set(
    project.observations
      .filter((observation) => observation.tagIds.includes(tagId))
      .map((observation) => {
        const document = project.documents.find((item) => item.id === observation.documentId);
        return document?.participantId || document?.participantLabel || observation.documentId;
      }),
  ).size;
}

export function getTagUsageSummary(project: Project, tagId: string): TagUsageSummary {
  const observations = project.observations.filter((observation) => observation.tagIds.includes(tagId));
  const linkedTrendCount = new Set(observations.flatMap((observation) => observation.trendIds)).size;
  return {
    observationCount: observations.length,
    participantCount: getParticipantCoverageForTag(project, tagId),
    linkedTrendCount,
    lastUsedAt: observations.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]?.updatedAt,
  };
}

export function findSimilarTags(project: Project, draft: string, limit = 5, excludeTagIds: string[] = []): TagSuggestion[] {
  const normalizedDraft = normalizeTagName(draft);
  const queryTokens = tokenizeTagName(draft);
  if (normalizedDraft.length < 2 && queryTokens.length === 0) return [];

  return project.tags
    .filter((tag) => !excludeTagIds.includes(tag.id))
    .map((tag) => scoreTag(project, tag, normalizedDraft, queryTokens))
    .filter((suggestion) => suggestion.score >= 0.16)
    .sort((a, b) => b.score - a.score || b.summary.observationCount - a.summary.observationCount || a.tag.name.localeCompare(b.tag.name))
    .slice(0, limit);
}

export function hasStrongTagMatch(suggestions: TagSuggestion[], threshold = STRONG_TAG_MATCH_THRESHOLD): boolean {
  return suggestions.some((suggestion) => suggestion.reason === "Exact tag match" || suggestion.reason === "Singular/plural match" || suggestion.score >= threshold);
}

export function getRecentTags(project: Project, limit = 5, excludeTagIds: string[] = []): Array<Tag & { summary: TagUsageSummary }> {
  return project.tags
    .filter((tag) => !excludeTagIds.includes(tag.id))
    .map((tag) => ({ tag, summary: getTagUsageSummary(project, tag.id) }))
    .filter((item) => item.summary.observationCount > 0)
    .sort((a, b) =>
      (b.summary.lastUsedAt || "").localeCompare(a.summary.lastUsedAt || "")
      || b.summary.observationCount - a.summary.observationCount
      || b.summary.participantCount - a.summary.participantCount
      || a.tag.name.localeCompare(b.tag.name))
    .slice(0, limit)
    .map(({ tag, summary }) => ({ ...tag, summary }));
}

function scoreTag(project: Project, tag: Tag, normalizedDraft: string, queryTokens: string[]): TagSuggestion {
  const normalizedTag = normalizeTagName(tag.name);
  const tagTokens = tokenizeTagName(tag.name);
  let score = 0;
  let reason = "Similar wording";

  if (normalizedTag === normalizedDraft) {
    return { tag, score: 1, reason: "Exact tag match", summary: getTagUsageSummary(project, tag.id) };
  }

  const singularDraft = queryTokens.join(" ");
  const singularTag = tagTokens.join(" ");
  if (singularDraft && singularTag && singularDraft === singularTag) {
    return { tag, score: 0.91, reason: "Singular/plural match", summary: getTagUsageSummary(project, tag.id) };
  }

  if (normalizedDraft.length >= 4 && (normalizedTag.includes(normalizedDraft) || normalizedDraft.includes(normalizedTag))) {
    score = Math.max(score, 0.68);
    reason = "Exact wording overlap";
  }

  const partialMatches = queryTokens.filter((queryToken) => queryToken.length >= 4 && tagTokens.some((tagToken) => tagToken.includes(queryToken) || queryToken.includes(tagToken))).length;
  if (partialMatches >= Math.min(2, queryTokens.length) || (queryTokens.length === 1 && partialMatches === 1)) {
    score = Math.max(score, 0.42 + partialMatches * 0.11);
    reason = "Shared keyword";
  }

  const overlap = overlapRatio(queryTokens, tagTokens);
  if (queryTokens.length > 1 && overlap >= 0.5) {
    score = Math.max(score, 0.44 + overlap * 0.34);
    reason = "Shared keywords";
  }

  const fuzzy = diceCoefficient(normalizedDraft, normalizedTag);
  if (fuzzy >= 0.72 && normalizedDraft.length >= 6 && normalizedTag.length >= 6) {
    score = Math.max(score, fuzzy * 0.82);
    reason = "Similar wording";
  }

  return { tag, score: Number(score.toFixed(3)), reason, summary: getTagUsageSummary(project, tag.id) };
}

function overlapRatio(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const bSet = new Set(b);
  const overlap = a.filter((token) => bSet.has(token)).length;
  return overlap / a.length;
}

function diceCoefficient(a: string, b: string): number {
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const aBigrams = bigrams(a);
  const bBigrams = bigrams(b);
  let overlap = 0;
  const counts = new Map<string, number>();
  bBigrams.forEach((bigram) => counts.set(bigram, (counts.get(bigram) || 0) + 1));
  aBigrams.forEach((bigram) => {
    const count = counts.get(bigram) || 0;
    if (count > 0) {
      overlap += 1;
      counts.set(bigram, count - 1);
    }
  });
  return (2 * overlap) / (aBigrams.length + bBigrams.length);
}

function bigrams(value: string): string[] {
  const compact = value.replace(/\s+/g, " ");
  return Array.from({ length: Math.max(0, compact.length - 1) }, (_, index) => compact.slice(index, index + 2));
}

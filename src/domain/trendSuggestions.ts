import type { Project, Trend } from "../types";

export type TrendSuggestion = {
  trend: Trend;
  score: number;
  reason: string;
};

const STOPWORDS = new Set(["a", "an", "and", "are", "as", "at", "be", "before", "by", "for", "from", "in", "is", "it", "of", "on", "or", "that", "the", "this", "to", "when", "with"]);
const STRONG_MATCH_THRESHOLD = 0.42;

export function getTrendSuggestions(project: Project, draft: string, limit = 5): TrendSuggestion[] {
  const query = normalizeTrendText(draft);
  const queryTokens = tokenizeTrendText(draft);
  if (query.length < 2 && queryTokens.length === 0) return [];

  return project.trends
    .filter((trend) => !trend.archivedAt)
    .map((trend) => scoreTrend(project, trend, query, queryTokens))
    .filter((suggestion) => suggestion.score > 0.12)
    .sort((a, b) => b.score - a.score || a.trend.title.localeCompare(b.trend.title))
    .slice(0, limit);
}

export function hasStrongTrendMatch(suggestions: TrendSuggestion[], threshold = STRONG_MATCH_THRESHOLD): boolean {
  return suggestions.some((suggestion) => suggestion.reason === "Exact title match" || suggestion.score >= threshold);
}

export function normalizeTrendText(value: string): string {
  return value.toLocaleLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

export function tokenizeTrendText(value: string): string[] {
  return [...new Set(normalizeTrendText(value).split(" ").filter((token) => token.length > 1 && !STOPWORDS.has(token)))];
}

function scoreTrend(project: Project, trend: Trend, query: string, queryTokens: string[]): TrendSuggestion {
  const title = normalizeTrendText(trend.title);
  const titleTokens = tokenizeTrendText(trend.title);
  const context = buildTrendContext(project, trend);
  const contextTokens = tokenizeTrendText(context);
  let score = 0;
  let reason = "Similar wording";

  if (query && title === query) return { trend, score: 1, reason: "Exact title match" };

  if (query.length >= 2 && (title.includes(query) || query.includes(title))) {
    score = Math.max(score, 0.72);
    reason = "Title contains typed text";
  }

  const partialMatches = queryTokens.filter((queryToken) => titleTokens.some((titleToken) => titleToken.includes(queryToken) || queryToken.includes(titleToken))).length;
  if (partialMatches) {
    score = Math.max(score, 0.38 + partialMatches * 0.1);
    reason = "Shared title keyword";
  }

  const titleOverlap = overlapRatio(queryTokens, titleTokens);
  if (titleOverlap > 0) {
    score = Math.max(score, 0.26 + titleOverlap * 0.54);
    reason = titleOverlap >= 0.5 ? "Shared title keywords" : reason;
  }

  const contextOverlap = overlapRatio(queryTokens, contextTokens);
  if (contextOverlap > 0) {
    const contextScore = 0.22 + contextOverlap * 0.5;
    if (contextScore > score) {
      score = contextScore;
      reason = "Linked observation match";
    }
  }

  const bigramScore = diceCoefficient(query, title) * 0.46;
  if (bigramScore > score) {
    score = bigramScore;
    reason = "Similar wording";
  }

  return { trend, score: Number(score.toFixed(3)), reason };
}

function buildTrendContext(project: Project, trend: Trend): string {
  const observations = project.observations.filter((observation) => trend.observationIds.includes(observation.id));
  return [trend.title, trend.description, ...observations.flatMap((observation) => [observation.note, observation.quote])].join(" ");
}

function overlapRatio(queryTokens: string[], candidateTokens: string[]): number {
  if (!queryTokens.length || !candidateTokens.length) return 0;
  const candidateSet = new Set(candidateTokens);
  const overlap = queryTokens.filter((token) => candidateSet.has(token)).length;
  return overlap / queryTokens.length;
}

function diceCoefficient(a: string, b: string): number {
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const aBigrams = bigrams(a);
  const bBigrams = bigrams(b);
  let overlap = 0;
  const bCounts = new Map<string, number>();
  bBigrams.forEach((bigram) => bCounts.set(bigram, (bCounts.get(bigram) || 0) + 1));
  aBigrams.forEach((bigram) => {
    const count = bCounts.get(bigram) || 0;
    if (count > 0) {
      overlap += 1;
      bCounts.set(bigram, count - 1);
    }
  });
  return (2 * overlap) / (aBigrams.length + bBigrams.length);
}

function bigrams(value: string): string[] {
  const compact = value.replace(/\s+/g, " ");
  return Array.from({ length: Math.max(0, compact.length - 1) }, (_, index) => compact.slice(index, index + 2));
}

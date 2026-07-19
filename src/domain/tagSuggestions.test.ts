import { describe, expect, it } from "vitest";
import { createEmptyProject, recordBase } from "./project";
import { findSimilarTags, getRecentTags, getTagUsageSummary, hasStrongTagMatch, normalizeTagName } from "./tagSuggestions";

describe("tagSuggestions", () => {
  function buildProject() {
    const project = createEmptyProject("Study", "2026-07-18T10:00:00.000Z");
    project.documents.push(
      { ...recordBase("D1", "2026-07-18T10:00:00.000Z"), filename: "P1.md", title: "P1", kind: "interview", participantId: "P1", participantLabel: "P1", metadata: {}, content: "", contentHash: "" },
      { ...recordBase("D2", "2026-07-18T10:00:00.000Z"), filename: "P2.md", title: "P2", kind: "interview", participantId: "P2", participantLabel: "P2", metadata: {}, content: "", contentHash: "" },
    );
    project.tags.push(
      { ...recordBase("TAG-1"), name: "Medication management", color: "#e8eef7" },
      { ...recordBase("TAG-2"), name: "Managing medications", color: "#e8eef7" },
      { ...recordBase("TAG-3"), name: "Medication reminders", color: "#e8eef7" },
      { ...recordBase("TAG-4"), name: "Family coordination", color: "#e8eef7" },
      { ...recordBase("TAG-5"), name: "Uncertainty", color: "#e8eef7" },
    );
    project.observations.push(
      { ...recordBase("A1", "2026-07-18T09:00:00.000Z"), documentId: "D1", quote: "q1", note: "n1", author: "TY", tagIds: ["TAG-1"], patternIds: [], trendIds: ["T1"], memoIds: [] },
      { ...recordBase("A2", "2026-07-18T08:00:00.000Z"), documentId: "D1", quote: "q2", note: "n2", author: "TY", tagIds: ["TAG-1", "TAG-4"], patternIds: [], trendIds: ["T2"], memoIds: [] },
      { ...recordBase("A3", "2026-07-18T07:00:00.000Z"), documentId: "D2", quote: "q3", note: "n3", author: "TY", tagIds: ["TAG-2"], patternIds: [], trendIds: ["T1"], memoIds: [] },
      { ...recordBase("A4", "2026-07-18T06:00:00.000Z"), documentId: "D2", quote: "q4", note: "n4", author: "TY", tagIds: ["TAG-3"], patternIds: [], trendIds: ["T3"], memoIds: [] },
      { ...recordBase("A5", "2026-07-18T11:00:00.000Z"), documentId: "D2", quote: "q5", note: "n5", author: "TY", tagIds: ["TAG-5"], patternIds: [], trendIds: [], memoIds: [] },
    );
    return project;
  }

  it("detects exact duplicates", () => {
    const suggestions = findSimilarTags(buildProject(), "Medication management");
    expect(suggestions[0].tag.name).toBe("Medication management");
    expect(suggestions[0].reason).toBe("Exact tag match");
    expect(hasStrongTagMatch(suggestions)).toBe(true);
  });

  it("matches capitalization differences", () => {
    const suggestions = findSimilarTags(buildProject(), "medication MANAGEMENT");
    expect(suggestions[0].tag.name).toBe("Medication management");
  });

  it("normalizes whitespace", () => {
    const suggestions = findSimilarTags(buildProject(), "  medication   management ");
    expect(suggestions[0].tag.name).toBe("Medication management");
    expect(normalizeTagName("  medication   management ")).toBe("medication management");
  });

  it("supports conservative singular plural matching", () => {
    const suggestions = findSimilarTags(buildProject(), "Managing medication");
    expect(suggestions[0].reason).toBe("Singular/plural match");
  });

  it("supports partial matching for meaningful phrases", () => {
    const suggestions = findSimilarTags(buildProject(), "medication");
    expect(suggestions.map((item) => item.tag.name)).toContain("Medication management");
  });

  it("keeps fuzzy ranking conservative", () => {
    const suggestions = findSimilarTags(buildProject(), "medication managemnt");
    expect(suggestions[0].tag.name).toBe("Medication management");
    expect(hasStrongTagMatch(suggestions)).toBe(true);
  });

  it("does not strongly match unrelated tags that share little context", () => {
    const suggestions = findSimilarTags(buildProject(), "doctor trust");
    expect(suggestions.some((item) => item.score >= 0.72)).toBe(false);
  });

  it("reports usage counts and participant coverage", () => {
    const summary = getTagUsageSummary(buildProject(), "TAG-1");
    expect(summary.observationCount).toBe(2);
    expect(summary.participantCount).toBe(1);
    expect(summary.linkedTrendCount).toBe(2);
  });

  it("orders recent tags by recency first and usage second", () => {
    const recent = getRecentTags(buildProject(), 3);
    expect(recent[0].name).toBe("Uncertainty");
    expect(recent.map((item) => item.name)).toContain("Medication management");
  });
});

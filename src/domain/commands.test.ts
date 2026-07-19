import { describe, expect, it } from "vitest";
import { createEmptyProject } from "./project";
import { archiveDocument, createObservationFromSelection, createTrend, deleteDocument, deleteTrend, linkTrendToInsight, mergeTags, mergeTrends, promoteTrendToInsight, renameProject, restoreDocument, updateDocumentContent, updateDocumentMemo, updateObservationMemo, updateTrendMemo } from "./commands";

describe("research commands", () => {
  it("creates an annotation, observation, and deduplicated tags from a selection", () => {
    const project = createEmptyProject("Study");
    project.documents.push({
      schemaVersion: 3, id: "D1", filename: "P1.md", title: "P1", kind: "interview", metadata: {}, content: "A useful quote.", contentHash: "", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });
    const next = createObservationFromSelection(project, {
      documentId: "D1", startOffset: 2, endOffset: 14, quote: "useful quote", note: "Analytic note", author: "TY", color: "evidence", tagNames: ["Expertise", "expertise"], trendIds: [],
    });

    expect(next.observations).toHaveLength(1);
    expect(next.annotations[0].exactText).toBe("useful quote");
    expect(next.tags).toHaveLength(1);
    expect(next.observations[0].tagIds).toEqual([next.tags[0].id]);
  });

  it("promotes a trend into a traceable theoretical insight", () => {
    const project = createEmptyProject("Study");
    project.trends.push({ schemaVersion: 3, id: "T0001", title: "Informal coordination", description: "", patternIds: [], observationIds: ["A0001"], memoIds: [], status: "supported", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" });
    const next = promoteTrendToInsight(project, "T0001", "Coordination work is infrastructural", "Evidence across participants");
    expect(next.insights[0]).toMatchObject({ trendIds: ["T0001"], supportingObservationIds: ["A0001"], confidence: "tentative" });
  });

  it("re-anchors highlights after a transcript edit when the quote is still unique", () => {
    const project = createEmptyProject("Study");
    project.documents.push({
      schemaVersion: 3, id: "D1", filename: "P1.md", title: "P1", kind: "interview", metadata: {}, content: "Old intro.\n\nA useful quote.", contentHash: "", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });
    const withObservation = createObservationFromSelection(project, {
      documentId: "D1", startOffset: 14, endOffset: 28, quote: "A useful quote", note: "Analytic note", author: "TY", color: "evidence", tagNames: [], trendIds: [],
    });

    const next = updateDocumentContent(withObservation, "D1", "New intro.\n\nA useful quote.");

    expect(next.documents[0].content).toContain("New intro");
    expect(next.annotations[0]).toMatchObject({ startOffset: 12, endOffset: 26, anchorStatus: "anchored" });
  });

  it("marks highlights unresolved after a transcript edit when the quote is ambiguous", () => {
    const project = createEmptyProject("Study");
    project.documents.push({
      schemaVersion: 3, id: "D1", filename: "P1.md", title: "P1", kind: "interview", metadata: {}, content: "A useful quote.", contentHash: "", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });
    const withObservation = createObservationFromSelection(project, {
      documentId: "D1", startOffset: 0, endOffset: 14, quote: "A useful quote", note: "Analytic note", author: "TY", color: "evidence", tagNames: [], trendIds: [],
    });

    const next = updateDocumentContent(withObservation, "D1", "A useful quote.\n\nA useful quote.");

    expect(next.annotations[0].anchorStatus).toBe("unresolved");
  });

  it("deletes a transcript but keeps linked observations when requested", () => {
    const project = createEmptyProject("Study");
    project.documents.push({
      schemaVersion: 3, id: "D1", filename: "P1.md", title: "P1", kind: "interview", metadata: {}, content: "A useful quote.", contentHash: "", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });
    const withObservation = createObservationFromSelection(project, {
      documentId: "D1", startOffset: 2, endOffset: 14, quote: "useful quote", note: "Analytic note", author: "TY", color: "evidence", tagNames: [], trendIds: [],
    });

    const next = deleteDocument(withObservation, "D1", "keep-observations");

    expect(next.documents).toHaveLength(0);
    expect(next.annotations).toHaveLength(0);
    expect(next.observations).toHaveLength(1);
    expect(next.observations[0].documentId).toBe("D1");
  });

  it("deletes a transcript and linked observations when requested", () => {
    const project = createEmptyProject("Study");
    project.documents.push({
      schemaVersion: 3, id: "D1", filename: "P1.md", title: "P1", kind: "interview", metadata: {}, content: "A useful quote.", contentHash: "", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });
    const withObservation = createObservationFromSelection(project, {
      documentId: "D1", startOffset: 2, endOffset: 14, quote: "useful quote", note: "Analytic note", author: "TY", color: "evidence", tagNames: [], trendIds: [],
    });

    const next = deleteDocument(withObservation, "D1", "delete-linked");

    expect(next.documents).toHaveLength(0);
    expect(next.annotations).toHaveLength(0);
    expect(next.observations).toHaveLength(0);
  });

  it("archives and restores a transcript without deleting its content", () => {
    const project = createEmptyProject("Study");
    project.documents.push({
      schemaVersion: 3, id: "D1", filename: "P1.md", title: "P1", kind: "interview", metadata: {}, content: "A useful quote.", contentHash: "", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });

    const archived = archiveDocument(project, "D1");
    expect(archived.documents[0].metadata._archivedAt).toBeTruthy();

    const restored = restoreDocument(archived, "D1");
    expect(restored.documents[0].metadata._archivedAt).toBeUndefined();
  });

  it("creates a new trend while saving an observation and links them together", () => {
    const project = createEmptyProject("Study");
    project.documents.push({
      schemaVersion: 3, id: "D1", filename: "P1.md", title: "P1", kind: "interview", metadata: {}, content: "A useful quote.", contentHash: "", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });
    const next = createObservationFromSelection(project, {
      documentId: "D1", startOffset: 0, endOffset: 14, quote: "A useful quote", note: "Analytic note", author: "TY", color: "important", tagNames: [], trendIds: [], newTrendTitle: "Researchers recover context after interruptions",
    });
    expect(next.trends).toHaveLength(1);
    expect(next.observations[0].trendIds).toEqual([next.trends[0].id]);
    expect(next.trends[0].observationIds).toEqual([next.observations[0].id]);
  });

  it("links an observation to an existing trend without creating a duplicate", () => {
    const project = createEmptyProject("Study");
    project.documents.push({
      schemaVersion: 3, id: "D1", filename: "P1.md", title: "P1", kind: "interview", metadata: {}, content: "A useful quote.", contentHash: "", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });
    project.trends.push({ schemaVersion: 3, id: "T0001", title: "Researchers recover context after interruptions", description: "", patternIds: [], observationIds: [], memoIds: [], status: "emerging", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" });

    const next = createObservationFromSelection(project, {
      documentId: "D1", startOffset: 0, endOffset: 14, quote: "A useful quote", note: "Analytic note", author: "TY", color: "important", tagNames: [], trendIds: ["T0001"], newTrendTitle: "",
    });

    expect(next.trends).toHaveLength(1);
    expect(next.observations[0].quote).toBe("A useful quote");
    expect(next.observations[0].trendIds).toEqual(["T0001"]);
    expect(next.trends[0].observationIds).toEqual([next.observations[0].id]);
  });

  it("unlinks observations when deleting a trend", () => {
    let project = createEmptyProject("Study");
    project = createTrend(project, "Invisible expertise");
    project.documents.push({
      schemaVersion: 3, id: "D1", filename: "P1.md", title: "P1", kind: "interview", metadata: {}, content: "A useful quote.", contentHash: "", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });
    const withObservation = createObservationFromSelection(project, {
      documentId: "D1", startOffset: 0, endOffset: 14, quote: "A useful quote", note: "Analytic note", author: "TY", color: "important", tagNames: [], trendIds: [project.trends[0].id],
    });
    const next = deleteTrend(withObservation, withObservation.trends[0].id);
    expect(next.trends).toHaveLength(0);
    expect(next.observations[0].trendIds).toEqual([]);
  });

  it("merges tags and deletes the source tag", () => {
    const project = createEmptyProject("Study");
    project.tags.push(
      { schemaVersion: 3, id: "TAG-1", name: "ff", color: "#e8eef7", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" },
      { schemaVersion: 3, id: "TAG-2", name: "coordination", color: "#e8eef7", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" },
    );
    project.observations.push({
      schemaVersion: 3, id: "A0001", documentId: "D1", quote: "Quote", note: "Note", author: "TY", tagIds: ["TAG-1"], patternIds: [], trendIds: [], memoIds: [], createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });
    const next = mergeTags(project, "TAG-1", "TAG-2");
    expect(next.tags.map((tag) => tag.id)).toEqual(["TAG-2"]);
    expect(next.observations[0].tagIds).toEqual(["TAG-2"]);
  });

  it("reuses an existing tag without creating a duplicate when observation input differs only by capitalization", () => {
    const project = createEmptyProject("Study");
    project.tags.push({ schemaVersion: 3, id: "TAG-1", name: "Medication management", color: "#e8eef7", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" });
    project.documents.push({
      schemaVersion: 3, id: "D1", filename: "P1.md", title: "P1", kind: "interview", metadata: {}, content: "A useful quote.", contentHash: "", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });

    const next = createObservationFromSelection(project, {
      documentId: "D1", startOffset: 0, endOffset: 14, quote: "A useful quote", note: "Analytic note", author: "TY", color: "important", tagNames: ["medication MANAGEMENT"], trendIds: [],
    });

    expect(next.tags).toHaveLength(1);
    expect(next.observations[0].tagIds).toEqual(["TAG-1"]);
  });

  it("still allows creating a new tag when no existing tag matches", () => {
    const project = createEmptyProject("Study");
    project.documents.push({
      schemaVersion: 3, id: "D1", filename: "P1.md", title: "P1", kind: "interview", metadata: {}, content: "A useful quote.", contentHash: "", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });

    const next = createObservationFromSelection(project, {
      documentId: "D1", startOffset: 0, endOffset: 14, quote: "A useful quote", note: "Analytic note", author: "TY", color: "important", tagNames: ["Family coordination"], trendIds: [],
    });

    expect(next.tags).toHaveLength(1);
    expect(next.tags[0].name).toBe("Family coordination");
  });

  it("merges a source trend into a target trend without deleting observations or quotes", () => {
    const project = createEmptyProject("Study");
    project.trends.push(
      { schemaVersion: 3, id: "T0001", title: "Context recovery", description: "Source note", patternIds: [], observationIds: ["A0001"], memoIds: ["M0001"], status: "emerging", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" },
      { schemaVersion: 3, id: "T0002", title: "Researchers recover context after interruptions", description: "Target note", patternIds: [], observationIds: ["A0002"], memoIds: ["M0002"], status: "supported", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" },
    );
    project.observations.push(
      { schemaVersion: 3, id: "A0001", documentId: "D1", quote: "I had to reopen three notes before the meeting made sense again.", note: "Participant rebuilds context after interruption", author: "TY", tagIds: [], patternIds: [], trendIds: ["T0001"], memoIds: [], createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" },
      { schemaVersion: 3, id: "A0002", documentId: "D2", quote: "The shared board helped everyone remember why the decision changed.", note: "Visible artifacts support context recovery", author: "TY", tagIds: [], patternIds: [], trendIds: ["T0002"], memoIds: [], createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" },
    );
    project.insights.push({ schemaVersion: 3, id: "I0001", title: "Insight", claim: "Insight", rationale: "", trendIds: ["T0001"], supportingObservationIds: ["A0001"], contradictingObservationIds: [], memoIds: [], confidence: "tentative", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" });

    const next = mergeTrends(project, "T0001", "T0002");

    expect(next.observations).toHaveLength(2);
    expect(next.observations.map((item) => item.quote)).toContain("I had to reopen three notes before the meeting made sense again.");
    expect(next.observations.find((item) => item.id === "A0001")?.trendIds).toEqual(["T0002"]);
    expect(next.trends.find((item) => item.id === "T0002")?.observationIds).toEqual(["A0002", "A0001"]);
    expect(next.trends.find((item) => item.id === "T0002")?.memoIds).toEqual(["M0002", "M0001"]);
    expect(next.trends.find((item) => item.id === "T0001")?.archivedAt).toBeTruthy();
    expect(next.insights[0].trendIds).toEqual(["T0002"]);
    expect(next.insights[0].supportingObservationIds).toEqual(["A0001"]);
  });

  it("renames the project for clearer folder identity", () => {
    const project = createEmptyProject("TrendCanvas_Projects");
    const next = renameProject(project, "Demo_Study");
    expect(next.name).toBe("Demo_Study");
  });

  it("links a trend to an insight and carries over supporting observations", () => {
    const project = createEmptyProject("Study");
    project.trends.push({ schemaVersion: 3, id: "T0001", title: "Informal coordination", description: "", patternIds: [], observationIds: ["A0001"], memoIds: [], status: "supported", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" });
    project.insights.push({ schemaVersion: 3, id: "I0001", title: "Insight", claim: "Insight", rationale: "", trendIds: [], supportingObservationIds: [], contradictingObservationIds: [], memoIds: [], confidence: "tentative", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" });

    const next = linkTrendToInsight(project, "T0001", "I0001");

    expect(next.insights[0].trendIds).toEqual(["T0001"]);
    expect(next.insights[0].supportingObservationIds).toEqual(["A0001"]);
  });

  it("updates transcript, observation, and trend memos without changing evidence links", () => {
    const project = createEmptyProject("Study");
    project.documents.push({
      schemaVersion: 3, id: "D1", filename: "P1.md", title: "P1", kind: "interview", metadata: {}, content: "Quote text.", contentHash: "", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });
    project.observations.push({
      schemaVersion: 3, id: "A0001", documentId: "D1", quote: "Quote text.", note: "Old observation memo", author: "TY", tagIds: ["TAG-1"], patternIds: [], trendIds: ["T0001"], memoIds: [], createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    });
    project.trends.push({ schemaVersion: 3, id: "T0001", title: "Informal coordination", description: "Old trend memo", patternIds: [], observationIds: ["A0001"], memoIds: [], status: "emerging", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" });

    const withTranscriptMemo = updateDocumentMemo(project, "D1", "Participant repeatedly describes context recovery.");
    const withObservationMemo = updateObservationMemo(withTranscriptMemo, "A0001", "Quote shows how artifacts support coordination.");
    const next = updateTrendMemo(withObservationMemo, "T0001", "May support a CHI finding.");

    expect(next.documents[0].metadata.memo).toBe("Participant repeatedly describes context recovery.");
    expect(next.observations[0].note).toBe("Quote shows how artifacts support coordination.");
    expect(next.observations[0]).toMatchObject({ quote: "Quote text.", tagIds: ["TAG-1"], trendIds: ["T0001"] });
    expect(next.trends[0]).toMatchObject({ description: "May support a CHI finding.", observationIds: ["A0001"] });
  });
});

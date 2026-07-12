import { describe, expect, it } from "vitest";
import { migrateLegacyProject } from "./migrations";

describe("migrateLegacyProject", () => {
  it("preserves documents and turns legacy observations into anchored version 3 evidence", () => {
    const project = migrateLegacyProject({
      mode: "demo",
      name: "Migraine study",
      transcripts: [
        {
          id: "P1.md",
          filename: "P1.md",
          title: "P1",
          content: "Before. The quote appears here. After.",
          extension: ".md",
          path: "transcripts/P1.md",
        },
      ],
      observations: [
        {
          id: "A0001",
          author: "TY",
          transcriptId: "P1.md",
          transcriptTitle: "P1",
          selectedText: "The quote appears here.",
          note: "Experiential knowledge precedes confirmation.",
          tags: ["expertise", "expertise"],
          trend: "Invisible knowledge",
          createdAt: "2026-07-09T00:00:00.000Z",
        },
      ],
    });

    expect(project.schemaVersion).toBe(3);
    expect(project.documents[0].filename).toBe("P1.md");
    expect(project.observations[0].quote).toBe("The quote appears here.");
    expect(project.tags).toHaveLength(1);
    expect(project.trends).toHaveLength(1);
    expect(project.annotations[0]).toMatchObject({
      documentId: "P1.md",
      startOffset: 8,
      endOffset: 31,
      exactText: "The quote appears here.",
      observationId: "A0001",
    });
  });

  it("marks an annotation unresolved when its quote cannot be found", () => {
    const project = migrateLegacyProject({
      mode: "demo",
      name: "Study",
      transcripts: [{ id: "P1.md", filename: "P1.md", title: "P1", content: "Different text", extension: ".md", path: "transcripts/P1.md" }],
      observations: [{ id: "A0001", author: "TY", transcriptId: "P1.md", transcriptTitle: "P1", selectedText: "Missing quote", note: "Note", tags: [], createdAt: "2026-07-09T00:00:00.000Z" }],
    });

    expect(project.annotations[0].anchorStatus).toBe("unresolved");
    expect(project.annotations[0].startOffset).toBe(-1);
  });
});

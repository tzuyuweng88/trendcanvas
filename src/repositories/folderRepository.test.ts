import { describe, expect, it } from "vitest";
import { createEmptyProject, recordBase } from "../domain/project";
import { FolderProjectRepository } from "./folderRepository";

class MockFile {
  constructor(private value: string) {}
  async text() { return this.value; }
}

class MockFileHandle {
  constructor(public name: string, private value = "") {}
  async getFile() { return new MockFile(this.value); }
  async createWritable() {
    return {
      write: async (next: string) => { this.value = next; },
      close: async () => undefined,
    };
  }
  read() { return this.value; }
}

class MockDirectoryHandle {
  name: string;
  private directories = new Map<string, MockDirectoryHandle>();
  private files = new Map<string, MockFileHandle>();

  constructor(name: string) {
    this.name = name;
  }

  async getDirectoryHandle(name: string, options?: { create?: boolean }) {
    const existing = this.directories.get(name);
    if (existing) return existing;
    if (!options?.create) throw new Error(`Directory not found: ${name}`);
    const next = new MockDirectoryHandle(name);
    this.directories.set(name, next);
    return next;
  }

  async getFileHandle(name: string, options?: { create?: boolean }) {
    const existing = this.files.get(name);
    if (existing) return existing;
    if (!options?.create) throw new Error(`File not found: ${name}`);
    const next = new MockFileHandle(name);
    this.files.set(name, next);
    return next;
  }

  async removeEntry(name: string) {
    this.files.delete(name);
    this.directories.delete(name);
  }

  async *values() {
    for (const directory of this.directories.values()) {
      yield {
        kind: "directory" as const,
        name: directory.name,
        getFileHandle: directory.getFileHandle.bind(directory),
        getDirectoryHandle: directory.getDirectoryHandle.bind(directory),
      };
    }
    for (const file of this.files.values()) yield { kind: "file" as const, name: file.name, getFile: () => file.getFile() };
  }

  file(name: string) {
    const handle = this.files.get(name);
    if (!handle) throw new Error(`Missing file ${name}`);
    return handle.read();
  }

  dir(name: string) {
    const handle = this.directories.get(name);
    if (!handle) throw new Error(`Missing directory ${name}`);
    return handle;
  }
}

describe("FolderProjectRepository", () => {
  it("checks whether a persisted folder handle still has write permission", async () => {
    const granted = { queryPermission: async () => "granted" };
    const prompt = { queryPermission: async () => "prompt" };

    await expect(FolderProjectRepository.hasReadWritePermission(granted as unknown as FileSystemDirectoryHandle)).resolves.toBe(true);
    await expect(FolderProjectRepository.hasReadWritePermission(prompt as unknown as FileSystemDirectoryHandle)).resolves.toBe(false);
  });

  it("inspects a selected parent folder without treating it as a project", async () => {
    const root = new MockDirectoryHandle("TrendCanvas_Projects");
    const nested = await root.getDirectoryHandle("Anticipatory_Care_Study", { create: true });
    await nested.getDirectoryHandle("transcripts", { create: true });

    const summary = await FolderProjectRepository.inspect(root as unknown as FileSystemDirectoryHandle, "/Users/tzu-yuweng/Documents/TrendCanvas_Projects");

    expect(summary.label).toBe("TrendCanvas_Projects");
    expect(summary.hasProjectJson).toBe(false);
    expect(summary.hasNestedProjects).toBe(true);
    expect(summary.nestedProjectNames).toEqual(["Anticipatory_Care_Study"]);
  });

  it("writes and reopens a full synthetic project", async () => {
    const root = new MockDirectoryHandle("SyntheticFolderProject");
    const repository = new (FolderProjectRepository as unknown as { new(root: FileSystemDirectoryHandle): FolderProjectRepository })(root as unknown as FileSystemDirectoryHandle);
    const at = "2026-07-11T20:00:00.000Z";
    const project = createEmptyProject("Synthetic Folder Proof", at);

    project.documents.push({
      ...recordBase("P99.md", at),
      filename: "P99.md",
      title: "Synthetic Folder Proof P99",
      kind: "interview",
      participantId: "P99",
      participantLabel: "P99 Synthetic",
      metadata: { role: "Caregiver", date: "2026-07-11", researcher: "Synthetic QA" },
      content: "Participant: I track the pattern before the visit.",
      contentHash: "abc12345",
    });
    project.tags.push({ ...recordBase("TAG-pattern", at), name: "pattern tracking", color: "#e8eef7" });
    project.annotations.push({
      ...recordBase("ANN0001", at),
      documentId: "P99.md",
      startOffset: 13,
      endOffset: 46,
      exactText: "I track the pattern before the visit.",
      prefix: "Participant: ",
      suffix: "",
      color: "evidence",
      observationId: "A0001",
      anchorStatus: "anchored",
    });
    project.observations.push({
      ...recordBase("A0001", at),
      documentId: "P99.md",
      annotationId: "ANN0001",
      quote: "I track the pattern before the visit.",
      note: "Synthetic QA observation.",
      author: "TY",
      tagIds: ["TAG-pattern"],
      patternIds: ["PATT0001"],
      trendIds: ["T0001"],
      memoIds: ["M0001"],
    });
    project.patterns.push({ ...recordBase("PATT0001", at), title: "Pattern tracking", description: "Participants stabilize recall.", observationIds: ["A0001"], memoIds: ["M0001"], status: "candidate" });
    project.trends.push({ ...recordBase("T0001", at), title: "Preparation infrastructure", description: "Participants build small memory systems.", patternIds: ["PATT0001"], observationIds: ["A0001"], memoIds: ["M0001"], status: "emerging" });
    project.memos.push({ ...recordBase("M0001", at), title: "Synthetic memo", body: "Memo body", memoType: "analytic", author: "TY", linkedEntityIds: ["A0001", "T0001"] });
    project.insights.push({ ...recordBase("I0001", at), title: "Insight", claim: "Insight", rationale: "Rationale", trendIds: ["T0001"], supportingObservationIds: ["A0001"], contradictingObservationIds: [], memoIds: ["M0001"], confidence: "tentative" });
    project.contributions.push({ ...recordBase("C0001", at), title: "Contribution", statement: "Statement", contributionType: "design", insightIds: ["I0001"], evidenceObservationIds: ["A0001"] });

    await repository.save(project);

    expect(root.file("project.json")).toContain("Synthetic Folder Proof");
    expect(root.dir("transcripts").file("P99.md")).toContain("Participant: I track the pattern before the visit.");
    expect(root.dir("annotations").file("P99.annotations.json")).toContain("\"ANN0001\"");
    expect(root.dir("observations").file("A0001.md")).toContain("# Observation A0001");
    expect(root.dir("tags").file("tags.json")).toContain("pattern tracking");
    expect(root.dir("patterns").file("PATT0001.md")).toContain("Pattern tracking");
    expect(root.dir("trends").file("T0001.md")).toContain("Preparation infrastructure");
    expect(root.dir("memos").file("M0001.md")).toContain("Synthetic memo");
    expect(root.dir("insights").file("I0001.md")).toContain("Insight");
    expect(root.dir("contributions").file("C0001.md")).toContain("Contribution");
    expect(root.dir("canvas").file("theory-map.json")).toContain("\"nodes\"");

    const reopened = await repository.open();
    expect(reopened.name).toBe("Synthetic Folder Proof");
    expect(reopened.documents[0].title).toBe("Synthetic Folder Proof P99");
    expect(reopened.observations[0].note).toBe("Synthetic QA observation.");
    expect(reopened.trends[0].title).toBe("Preparation infrastructure");
    expect(reopened.memos[0].title).toBe("Synthetic memo");
    expect(reopened.insights[0].title).toBe("Insight");
    expect(reopened.contributions[0].title).toBe("Contribution");
  });
});

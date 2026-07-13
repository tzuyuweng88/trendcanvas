import { migrateLegacyProject } from "../domain/migrations";
import type { LegacyObservation, LegacyProjectState, LegacyTranscript, Project, ResearchEntityKind } from "../types";
import type { FolderSelectionSummary, ProjectRepository } from "./projectRepository";
import { parseProjectBackup, serializeProject } from "./projectRepository";

export class FolderProjectRepository implements ProjectRepository {
  mode = "folder" as const;
  label: string;
  private constructor(private root: FileSystemDirectoryHandle) { this.label = root.name; }

  static async choose(): Promise<FolderProjectRepository> {
    return new FolderProjectRepository(await this.chooseHandle());
  }

  static async chooseHandle(): Promise<FileSystemDirectoryHandle> {
    if (!window.showDirectoryPicker) throw new Error("Folder projects require a Chromium-based browser.");
    const root = await window.showDirectoryPicker();
    const permission = await root.requestPermission?.({ mode: "readwrite" });
    if (permission && permission !== "granted") throw new Error("Read and write permission is required for this project folder.");
    return root;
  }

  static async inspect(root: FileSystemDirectoryHandle, displayPath?: string): Promise<FolderSelectionSummary> {
    let hasProjectJson = false;
    try {
      await root.getFileHandle("project.json");
      hasProjectJson = true;
    } catch { /* absent */ }

    const nestedProjectNames: string[] = [];
    for await (const entry of root.values()) {
      if (entry.kind !== "directory") continue;
      let looksLikeProject = false;
      try {
        await entry.getFileHandle?.("project.json");
        looksLikeProject = true;
      } catch { /* not a project file */ }
      if (!looksLikeProject) {
        try {
          await entry.getDirectoryHandle?.("transcripts");
          looksLikeProject = true;
        } catch { /* not a project folder */ }
      }
      if (looksLikeProject) nestedProjectNames.push(entry.name);
    }

    return {
      label: root.name,
      displayPath,
      hasProjectJson,
      hasNestedProjects: nestedProjectNames.length > 0,
      nestedProjectNames,
    };
  }

  static fromHandle(root: FileSystemDirectoryHandle): FolderProjectRepository {
    return new FolderProjectRepository(root);
  }

  static async hasReadWritePermission(root: FileSystemDirectoryHandle): Promise<boolean> {
    try {
      const permission = await root.queryPermission?.({ mode: "readwrite" });
      return permission === "granted";
    } catch {
      return false;
    }
  }

  async open(): Promise<Project> {
    try {
      const file = await (await this.root.getFileHandle("project.json")).getFile();
      return parseProjectBackup(await file.text());
    } catch {
      return this.openLegacyFolder();
    }
  }

  async save(project: Project): Promise<void> {
    await Promise.all(["transcripts", "annotations", "observations", "tags", "patterns", "trends", "memos", "insights", "contributions", "canvas", "exports"].map((name) => this.root.getDirectoryHandle(name, { create: true })));
    await writeText(this.root, "project.json", serializeProject(project));
    const dirs = {
      annotations: await this.root.getDirectoryHandle("annotations"), observations: await this.root.getDirectoryHandle("observations"),
      tags: await this.root.getDirectoryHandle("tags"), patterns: await this.root.getDirectoryHandle("patterns"), trends: await this.root.getDirectoryHandle("trends"),
      memos: await this.root.getDirectoryHandle("memos"), insights: await this.root.getDirectoryHandle("insights"), contributions: await this.root.getDirectoryHandle("contributions"), canvas: await this.root.getDirectoryHandle("canvas"),
    };
    await Promise.all([
      ...project.documents.map(async (document) => writeText(await this.root.getDirectoryHandle("transcripts"), document.filename, document.content)),
      ...project.documents.map((document) => writeText(dirs.annotations, `${stem(document.filename)}.annotations.json`, JSON.stringify(project.annotations.filter((item) => item.documentId === document.id), null, 2))),
      ...project.observations.map((item) => writeText(dirs.observations, `${item.id}.md`, observationMarkdown(project, item.id))),
      writeText(dirs.tags, "tags.json", JSON.stringify(project.tags, null, 2)),
      ...project.patterns.map((item) => writeText(dirs.patterns, `${item.id}.md`, entityMarkdown(item.title, item.description, item))),
      ...project.trends.map((item) => writeText(dirs.trends, `${item.id}.md`, entityMarkdown(item.title, item.description, item))),
      ...project.memos.map((item) => writeText(dirs.memos, `${item.id}.md`, entityMarkdown(item.title, item.body, item))),
      ...project.insights.map((item) => writeText(dirs.insights, `${item.id}.md`, entityMarkdown(item.title, `${item.claim}\n\n${item.rationale}`, item))),
      ...project.contributions.map((item) => writeText(dirs.contributions, `${item.id}.md`, entityMarkdown(item.title, item.statement, item))),
      writeText(dirs.canvas, "theory-map.json", JSON.stringify(project.canvas, null, 2)),
    ]);
  }

  async deleteRecord(kind: ResearchEntityKind, id: string): Promise<void> {
    try {
      if (kind === "document") {
        await (await this.root.getDirectoryHandle("transcripts")).removeEntry?.(id);
        return;
      }
      if (kind === "annotation") {
        await (await this.root.getDirectoryHandle("annotations")).removeEntry?.(`${id}.annotations.json`);
        return;
      }
      const folder = kind === "observation" ? "observations" : `${kind}s`;
      const extension = kind === "tag" ? ".json" : ".md";
      await (await this.root.getDirectoryHandle(folder)).removeEntry?.(`${id}${extension}`);
    } catch {
      return;
    }
  }
  async checkStorage(_project: Project) {
    let projectJsonExists = false;
    try {
      await this.root.getFileHandle("project.json");
      projectJsonExists = true;
    } catch { /* absent */ }
    const canWrite = (await this.root.queryPermission?.({ mode: "readwrite" })) !== "denied";
    return { mode: "folder" as const, projectJsonExists, canWrite };
  }
  async exportProject(project: Project): Promise<string> { return serializeProject(project); }

  private async openLegacyFolder(): Promise<Project> {
    const transcriptsDir = await this.root.getDirectoryHandle("transcripts", { create: true });
    const transcripts: LegacyTranscript[] = [];
    for await (const entry of transcriptsDir.values()) {
      if (entry.kind !== "file" || !/\.(md|txt)$/i.test(entry.name)) continue;
      const content = await (await entry.getFile()).text();
      transcripts.push({ id: entry.name, filename: entry.name, title: stem(entry.name), content, extension: entry.name.toLowerCase().endsWith(".txt") ? ".txt" : ".md", path: `transcripts/${entry.name}` });
    }
    const observations: LegacyObservation[] = [];
    try {
      const observationsRoot = await this.root.getDirectoryHandle("observations", { create: true });
      let observationsDir = observationsRoot;
      try { observationsDir = await observationsRoot.getDirectoryHandle("TY"); } catch { /* version 3 uses the root */ }
      for await (const entry of observationsDir.values()) {
        if (entry.kind !== "file" || !entry.name.endsWith(".md")) continue;
        observations.push(parseLegacyObservation(await (await entry.getFile()).text(), stem(entry.name)));
      }
    } catch { /* empty project */ }
    const legacy: LegacyProjectState = { mode: "folder", name: this.root.name, transcripts, observations };
    return migrateLegacyProject(legacy);
  }
}

async function writeText(directory: FileSystemDirectoryHandle, filename: string, value: string): Promise<void> {
  const file = await directory.getFileHandle(filename, { create: true });
  const writable = await file.createWritable();
  await writable.write(value);
  await writable.close();
}

function observationMarkdown(project: Project, id: string): string {
  const item = project.observations.find((record) => record.id === id)!;
  const document = project.documents.find((record) => record.id === item.documentId);
  return `# Observation ${item.id}\n\nAuthor: ${item.author}\nTranscript: ${document?.filename || item.documentId}\nTags: ${item.tagIds.map((tagId) => project.tags.find((tag) => tag.id === tagId)?.name).filter(Boolean).join(", ")}\nPatterns: ${item.patternIds.join(", ")}\nTrends: ${item.trendIds.join(", ")}\nCreated: ${item.createdAt}\nUpdated: ${item.updatedAt}\n\n## Quote\n\n${item.quote.split("\n").map((line) => `> ${line}`).join("\n")}\n\n## Note\n\n${item.note}\n`;
}

function entityMarkdown(title: string, body: string, data: object): string { return `# ${title}\n\n${body}\n\n<!-- trendcanvas\n${JSON.stringify(data, null, 2)}\n-->\n`; }
function stem(filename: string): string { return filename.replace(/\.(md|txt)$/i, ""); }
function parseLegacyObservation(markdown: string, id: string): LegacyObservation {
  const field = (name: string) => markdown.match(new RegExp(`^${name}:\\s*(.*)$`, "m"))?.[1]?.trim() || "";
  const quote = markdown.match(/## Quote\s*\n\n([\s\S]*?)(?:\n\n## Note|$)/)?.[1]?.split("\n").map((line) => line.replace(/^>\s?/, "")).join("\n").trim() || "";
  const note = markdown.match(/## Note\s*\n\n([\s\S]*)$/)?.[1]?.trim() || "";
  return { id, author: field("Author") || "TY", transcriptId: field("Transcript"), transcriptTitle: stem(field("Transcript")), selectedText: quote, note, tags: field("Tags").split(",").map((item) => item.trim()).filter(Boolean), trend: field("Trend") || undefined, createdAt: field("Created") || new Date().toISOString() };
}

import type { Project, ResearchEntityKind } from "../types";

export interface ProjectRepository {
  mode: "browser" | "folder";
  label: string;
  open(): Promise<Project>;
  save(project: Project): Promise<void>;
  deleteRecord(kind: ResearchEntityKind, id: string): Promise<void>;
  checkStorage(project: Project): Promise<StorageCheckResult>;
  exportProject(project: Project): Promise<string>;
}

export interface FolderReconnectState {
  label?: string;
  path?: string;
}

export interface FolderSelectionSummary {
  label: string;
  displayPath?: string;
  hasProjectJson: boolean;
  hasNestedProjects: boolean;
  nestedProjectNames: string[];
}

export interface StorageCheckResult {
  mode: "browser" | "folder";
  projectJsonExists: boolean;
  canWrite: boolean;
}

export function serializeProject(project: Project): string {
  return JSON.stringify({ app: "TrendCanvas", exportedAt: new Date().toISOString(), project }, null, 2);
}

export function parseProjectBackup(value: string): Project {
  const parsed = JSON.parse(value) as { project?: Project } | Project;
  const project = "project" in parsed && parsed.project ? parsed.project : parsed as Project;
  if (project.schemaVersion !== 3 || !Array.isArray(project.documents) || !Array.isArray(project.observations)) throw new Error("This is not a supported TrendCanvas project.");
  return project;
}

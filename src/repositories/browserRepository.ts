import { demoLegacyProject } from "../demo";
import { migrateLegacyProject } from "../domain/migrations";
import type { LegacyProjectState, Project, ResearchEntityKind } from "../types";
import type { ProjectRepository } from "./projectRepository";
import { serializeProject } from "./projectRepository";

const DB_NAME = "trendcanvas";
const STORE = "projects";
const ACTIVE_ID = "active";
const LEGACY_KEY = "trendcanvas.local.project.v2";

export class BrowserProjectRepository implements ProjectRepository {
  mode = "browser" as const;
  label = "On this device";

  async open(): Promise<Project> {
    const stored = await readDatabase();
    if (stored) return stored;
    const legacyText = localStorage.getItem(LEGACY_KEY);
    const legacy = legacyText ? JSON.parse(legacyText) as LegacyProjectState : demoLegacyProject;
    const migrated = migrateLegacyProject(legacy);
    await this.save(migrated);
    return migrated;
  }

  async save(project: Project): Promise<void> { await writeDatabase(project); }
  async deleteRecord(_kind: ResearchEntityKind, _id: string): Promise<void> { return; }
  async checkStorage(_project: Project) {
    return { mode: "browser" as const, projectJsonExists: false, canWrite: true };
  }
  async exportProject(project: Project): Promise<string> { return serializeProject(project); }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readDatabase(): Promise<Project | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).get(ACTIVE_ID);
    request.onsuccess = () => resolve((request.result as Project | undefined) ?? null);
    request.onerror = () => reject(request.error);
  });
}

async function writeDatabase(project: Project): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).put(project, ACTIVE_ID);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

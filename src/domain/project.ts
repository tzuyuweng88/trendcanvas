import type { BaseRecord, Project } from "../types";

export function nowIso(): string { return new Date().toISOString(); }

export function recordBase(id: string, at = nowIso()): BaseRecord {
  return { schemaVersion: 3, id, createdAt: at, updatedAt: at };
}

export function createEmptyProject(name: string, at = nowIso()): Project {
  return {
    schemaVersion: 3,
    id: slug(name) || "trendcanvas-project",
    name,
    defaultAuthor: "TY",
    createdAt: at,
    updatedAt: at,
    documents: [], annotations: [], observations: [], tags: [], patterns: [], trends: [], memos: [], insights: [], contributions: [], links: [],
    canvas: { nodes: {}, links: [] },
  };
}

export function nextId(prefix: string, records: Array<{ id: string }>, digits = 4): string {
  const highest = records.reduce((max, record) => {
    const match = record.id.match(new RegExp(`^${prefix}(\\d+)$`));
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `${prefix}${String(highest + 1).padStart(digits, "0")}`;
}

export function slug(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function hashContent(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

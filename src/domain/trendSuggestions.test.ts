import { describe, expect, it } from "vitest";
import { createEmptyProject } from "./project";
import { getTrendSuggestions, hasStrongTrendMatch } from "./trendSuggestions";
import type { Project, Trend } from "../types";

const at = "2026-01-01T00:00:00.000Z";

function trend(id: string, title: string, description = "", archivedAt?: string): Trend {
  return { schemaVersion: 3, id, title, description, patternIds: [], observationIds: [], memoIds: [], status: "emerging", createdAt: at, updatedAt: at, archivedAt };
}

function study(): Project {
  const project = createEmptyProject("Suggestion Study", at);
  project.trends.push(
    trend("T0001", "Researchers recover context after interruptions"),
    trend("T0002", "Teams overlook informal coordination work"),
    trend("T0003", "Repeated friction becomes visible during handoff"),
    trend("T0004", "Meeting logistics shape documentation habits"),
  );
  return project;
}

describe("trend suggestions", () => {
  it("ranks exact title matches first and marks them strong", () => {
    const project = study();
    const suggestions = getTrendSuggestions(project, "Researchers recover context after interruptions");

    expect(suggestions[0]).toMatchObject({ trend: { id: "T0001" }, reason: "Exact title match" });
    expect(hasStrongTrendMatch(suggestions)).toBe(true);
  });

  it("finds partial word matches such as context", () => {
    const suggestions = getTrendSuggestions(study(), "context");

    expect(suggestions.map((item) => item.trend.id)).toContain("T0001");
  });

  it("ranks shared keyword overlap above unrelated trends", () => {
    const suggestions = getTrendSuggestions(study(), "informal coordination overlooked");

    expect(suggestions[0].trend.id).toBe("T0002");
    expect(suggestions.map((item) => item.trend.id)).not.toContain("T0004");
  });

  it("uses linked observation context when title does not contain the typed word", () => {
    const project = study();
    project.trends[1].observationIds = ["A0001"];
    project.observations.push({
      schemaVersion: 3,
      id: "A0001",
      documentId: "D1",
      quote: "The team dismissed small handoff problems until the facilitator escalated.",
      note: "Dismissal makes informal coordination work hard to see.",
      author: "TY",
      tagIds: [],
      patternIds: [],
      trendIds: ["T0002"],
      memoIds: [],
      createdAt: at,
      updatedAt: at,
    });

    const suggestions = getTrendSuggestions(project, "dismissed small handoff");

    expect(suggestions[0].trend.id).toBe("T0002");
    expect(suggestions[0].reason).toMatch(/observation/i);
  });

  it("excludes archived trends", () => {
    const project = study();
    project.trends.push(trend("T9999", "Context recovery archived duplicate", "", at));

    const suggestions = getTrendSuggestions(project, "archived context recovery");

    expect(suggestions.map((item) => item.trend.id)).not.toContain("T9999");
  });

  it("does not mark low-similarity drafts as strong matches", () => {
    const suggestions = getTrendSuggestions(study(), "ocean color labels");

    expect(hasStrongTrendMatch(suggestions)).toBe(false);
  });
});

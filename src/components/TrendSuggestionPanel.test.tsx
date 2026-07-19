import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TrendNamingGuide } from "./TrendSuggestionPanel";

describe("TrendNamingGuide", () => {
  it("keeps trend help hidden by default", () => {
    const markup = renderToStaticMarkup(<TrendNamingGuide />);
    expect(markup).toContain("What is a trend?");
    expect(markup).not.toContain("A trend should be a repeated analytic pattern across observations, not just a topic.");
  });
});

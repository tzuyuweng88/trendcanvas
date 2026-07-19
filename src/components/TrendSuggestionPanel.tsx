import { AlertTriangle, Check, CircleHelp, CornerDownRight } from "lucide-react";
import { useState } from "react";
import { getTrendSuggestions, hasStrongTrendMatch, normalizeTrendText } from "../domain/trendSuggestions";
import type { Project, Trend } from "../types";

type Props = {
  project: Project;
  draft: string;
  dismissedDrafts: string[];
  onUseTrend: (trend: Trend) => void;
  onDismissDraft: (draft: string) => void;
};

export function TrendNamingGuide({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return <div className="trend-help">
    <button
      aria-expanded={open}
      className="trend-help-toggle"
      onClick={() => setOpen((value) => !value)}
      type="button"
    >
      <CircleHelp size={13} />
      What is a trend?
    </button>
    {open ? <div className="trend-naming-guide">
      <strong>A trend should be a repeated analytic pattern across observations, not just a topic.</strong>
      <div><span>Good</span><ul><li>Researchers recover context after interruptions</li><li>Teams turn scattered notes into shared evidence</li><li>Repeated workflow friction becomes visible during handoff</li></ul></div>
      <div><span>Less useful</span><ul><li>Meeting</li><li>Notes</li><li>Stress</li></ul></div>
    </div> : null}
  </div>;
}

export function TrendSuggestionPanel({ project, draft, dismissedDrafts, onUseTrend, onDismissDraft }: Props) {
  const suggestions = getTrendSuggestions(project, draft);
  const normalizedDraft = normalizeTrendText(draft);
  const dismissed = dismissedDrafts.includes(normalizedDraft);
  const strongMatch = !dismissed && hasStrongTrendMatch(suggestions);
  if (!normalizedDraft || suggestions.length === 0) return null;

  return <div className="trend-suggestions">
    {strongMatch ? <div className="similar-trend-warning">
      <div><AlertTriangle size={14} /><strong>Similar trend exists. Link to this instead?</strong></div>
      <p>{suggestions[0].trend.title}</p>
      <div>
        <button className="primary-button compact" onClick={() => onUseTrend(suggestions[0].trend)}><Check size={13} />Use existing trend</button>
        <button className="secondary-button compact" onClick={() => onDismissDraft(draft)}>Create new trend anyway</button>
        <button className="secondary-button compact" onClick={() => onDismissDraft(draft)}>Merge later</button>
      </div>
    </div> : null}
    <div className="suggestion-list">
      <span>Existing trends that may match</span>
      {suggestions.map((suggestion) => <button key={suggestion.trend.id} onClick={() => onUseTrend(suggestion.trend)}>
        <CornerDownRight size={13} />
        <strong>{suggestion.trend.title}</strong>
        <small>{suggestion.reason}</small>
      </button>)}
    </div>
  </div>;
}

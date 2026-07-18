import { AlertTriangle, ArrowUpRight, Check, Tag as TagIcon } from "lucide-react";
import { findSimilarTags, getRecentTags, hasStrongTagMatch, normalizeTagName } from "../domain/tagSuggestions";
import type { Project, Tag } from "../types";

type Props = {
  project: Project;
  draft: string;
  selectedTagIds: string[];
  onUseExistingTag: (tag: Tag) => void;
  onViewEvidence: (tag: Tag) => void;
  onCreateNewTagAnyway: (draft: string) => void;
};

export function TagSuggestionPanel({ project, draft, selectedTagIds, onUseExistingTag, onViewEvidence, onCreateNewTagAnyway }: Props) {
  const suggestions = findSimilarTags(project, draft, 5, selectedTagIds);
  const recentTags = getRecentTags(project, 5, selectedTagIds);
  const normalizedDraft = normalizeTagName(draft);
  const strongMatch = normalizedDraft ? hasStrongTagMatch(suggestions) : false;

  return <>
    {recentTags.length ? <div className="recent-tag-section">
      <span>Recent tags</span>
      <div className="recent-tag-row">
        {recentTags.map((tag) => <button className="recent-tag-chip" key={tag.id} onClick={() => onUseExistingTag(tag)} type="button">{tag.name}</button>)}
      </div>
    </div> : null}
    {normalizedDraft && suggestions.length ? <div className="trend-suggestions">
      {strongMatch ? <div className="similar-trend-warning">
        <div><AlertTriangle size={14} /><strong>Similar tag already exists. Reuse it first?</strong></div>
        <p>{suggestions[0].tag.name}</p>
        <div>
          <button className="primary-button compact" onClick={() => onUseExistingTag(suggestions[0].tag)} type="button"><Check size={13} />Use existing tag</button>
          <button className="secondary-button compact" onClick={() => onViewEvidence(suggestions[0].tag)} type="button"><ArrowUpRight size={13} />View evidence</button>
          <button className="secondary-button compact" onClick={() => onCreateNewTagAnyway(draft)} type="button">Create new tag anyway</button>
        </div>
      </div> : null}
      <div className="suggestion-list">
        <span>Existing tags that may match</span>
        {suggestions.map((suggestion) => <div className="tag-suggestion-row" key={suggestion.tag.id}>
          <div className="tag-suggestion-copy">
            <div className="tag-suggestion-heading"><TagIcon size={13} /><strong>{suggestion.tag.name}</strong></div>
            <small>{suggestion.reason}</small>
            <small>{suggestion.summary.observationCount} observations · {suggestion.summary.participantCount} participants · {suggestion.summary.linkedTrendCount} linked trends</small>
          </div>
          <div className="tag-suggestion-actions">
            <button className="secondary-button compact" onClick={() => onViewEvidence(suggestion.tag)} type="button">View evidence</button>
            <button className="primary-button compact" onClick={() => onUseExistingTag(suggestion.tag)} type="button">Use existing</button>
          </div>
        </div>)}
        <div className="tag-suggestion-footer">
          <button className="secondary-button compact" onClick={() => onCreateNewTagAnyway(draft)} type="button">Create new tag anyway</button>
        </div>
      </div>
    </div> : null}
  </>;
}

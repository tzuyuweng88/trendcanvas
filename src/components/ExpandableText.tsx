import { useId, useMemo, useState } from "react";

type Props = {
  text: string;
  previewLength?: number;
  className?: string;
  expandedClassName?: string;
  buttonClassName?: string;
  emptyText?: string;
  moreLabel?: string;
  lessLabel?: string;
};

export function ExpandableText({
  text,
  previewLength = 140,
  className,
  expandedClassName,
  buttonClassName,
  emptyText,
  moreLabel = "Show more",
  lessLabel = "Show less",
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const trimmed = text.trim();
  const needsExpansion = trimmed.length > previewLength;
  const preview = useMemo(() => {
    if (!needsExpansion) return trimmed;
    return `${trimmed.slice(0, previewLength).trimEnd()}…`;
  }, [needsExpansion, previewLength, trimmed]);

  if (!trimmed) return emptyText ? <span className={className}>{emptyText}</span> : null;

  return <>
    <span
      className={`${className || ""} ${expanded ? expandedClassName || "" : ""}`.trim()}
      id={id}
      title={trimmed}
    >
      {expanded || !needsExpansion ? trimmed : preview}
    </span>
    {needsExpansion ? <button
      aria-controls={id}
      aria-expanded={expanded}
      className={buttonClassName || "text-expand-button"}
      onClick={() => setExpanded((value) => !value)}
      type="button"
    >
      {expanded ? lessLabel : moreLabel}
    </button> : null}
  </>;
}

import type { PolicyCandidate } from '@/shared/messages/message-types';

/**
 * Visual confidence indicator for a policy candidate.
 *
 * Confidence bands are purely presentational heuristics:
 *   - 0-39  : low
 *   - 40-69 : medium
 *   - 70-100: high
 *
 * These are NOT statistically validated probabilities.
 */
export default function ConfidenceBadge({
  confidence,
}: {
  confidence: number;
}) {
  const getBand = (): { label: string; color: string } => {
    if (confidence >= 70) return { label: 'High', color: '#15803d' };
    if (confidence >= 40) return { label: 'Medium', color: '#b45309' };
    return { label: 'Low', color: '#b91c1c' };
  };

  const band = getBand();

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 11,
        fontWeight: 600,
        padding: '2px 8px',
        borderRadius: 10,
        background: `${band.color}15`,
        color: band.color,
        border: `1px solid ${band.color}40`,
      }}
    >
      <span>{band.label}</span>
      <span>{confidence}</span>
    </span>
  );
}

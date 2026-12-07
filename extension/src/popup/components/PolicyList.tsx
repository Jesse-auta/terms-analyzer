import type { PolicyCandidate } from '@/shared/messages/message-types';
import PolicyCandidateRow from './PolicyCandidateRow';

type Props = {
  label: string;
  candidates: PolicyCandidate[];
  selectedUrl: string | null;
  onSelect: (candidate: PolicyCandidate) => void;
};

/**
 * A section listing candidates for a single policy type (privacy or terms).
 */
export default function PolicyList({
  label,
  candidates,
  selectedUrl,
  onSelect,
}: Props) {
  if (candidates.length === 0) {
    return (
      <div style={{ padding: 10, color: '#6b7280', fontSize: 13 }}>
        No {label.toLowerCase()} candidates found.
      </div>
    );
  }

  return (
    <div>
      <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>
        {label} ({candidates.length})
      </div>
      {candidates.map((c) => (
        <PolicyCandidateRow
          key={c.url}
          candidate={c}
          isSelected={selectedUrl === c.url}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

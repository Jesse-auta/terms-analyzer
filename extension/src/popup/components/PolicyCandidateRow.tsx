import type { PolicyCandidate } from '@/shared/messages/message-types';
import ConfidenceBadge from './ConfidenceBadge';

type Props = {
  candidate: PolicyCandidate;
  isSelected: boolean;
  onSelect: (candidate: PolicyCandidate) => void;
};

/**
 * A single discoverable policy candidate row.
 *
 * Each row shows the URL, link text, confidence badge and detection
 * explanation. Selecting a row records the user's choice for that policy
 * type; selection does not confirm the candidate is official.
 */
export default function PolicyCandidateRow({
  candidate,
  isSelected,
  onSelect,
}: Props) {
  const handleClick = () => onSelect(candidate);

  return (
    <label
      style={{
        display: 'block',
        border: `1px solid ${isSelected ? '#2563eb' : '#e5e7eb'}`,
        borderRadius: 8,
        padding: 10,
        marginBottom: 8,
        cursor: 'pointer',
        background: isSelected ? '#eff6ff' : '#ffffff',
        transition: 'border-color 0.15s, box-shadow 0.15s',
      }}
      onClick={handleClick}
    >
      <div style={{ display: 'flex', alignItems: 'start', gap: 8 }}>
        <input
          type="radio"
          checked={isSelected}
          onChange={handleClick}
          style={{ marginTop: 2, accentColor: '#2563eb' }}
          readOnly
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <a
                href={candidate.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: '#2563eb',
                  textDecoration: 'none',
                  fontWeight: 600,
                  fontSize: 14,
                  overflowWrap: 'break-word',
                }}
              >
                {candidate.url}
              </a>
              <div style={{ fontSize: 12, color: '#4b5563', marginTop: 2 }}>
                "{candidate.text}"
              </div>
            </div>
            <ConfidenceBadge confidence={candidate.confidence} />
          </div>
          {candidate.isExternal && (
            <span
              style={{
                fontSize: 10,
                color: '#6b7280',
                background: '#e5e7eb',
                padding: '1px 6px',
                borderRadius: 4,
                display: 'inline-block',
                marginTop: 4,
              }}
            >
              External link
            </span>
          )}
          <div
            style={{
              fontSize: 11,
              color: '#6b7280',
              marginTop: 6,
              fontStyle: 'italic',
            }}
          >
            {candidate.explanation}
          </div>
        </div>
      </div>
    </label>
  );
}

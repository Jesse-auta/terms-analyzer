import { useCallback, useState } from 'react';
import type {
  DiscoveryResponse,
  PolicyCandidate,
} from '@/shared/messages/message-types';
import PolicyList from './components/PolicyList';

type Status = 'idle' | 'scanning' | 'success' | 'error';

type Selection = Record<'terms' | 'privacy', string | null>;

export default function App() {
  const [status, setStatus] = useState<Status>('idle');
  const [candidates, setCandidates] = useState<PolicyCandidate[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selection, setSelection] = useState<Selection>({ terms: null, privacy: null });

  const privacyCandidates = candidates.filter((c) => c.type === 'privacy');
  const termsCandidates = candidates.filter((c) => c.type === 'terms');

  const handleSelect = useCallback(
    (candidate: PolicyCandidate) => {
      setSelection((prev) => ({ ...prev, [candidate.type]: candidate.url }));
    },
    []
  );

  const handleFindPolicies = useCallback(async () => {
    setStatus('scanning');
    setError(null);
    // Reset previous selections so they don't silently carry over into new results.
    setSelection({ terms: null, privacy: null });

    try {
      const response = await new Promise<DiscoveryResponse | { error: string }>(
        (resolve) => {
          chrome.runtime.sendMessage(
            {
              type: 'POPUP_FIND_POLICIES',
              source: 'popup',
              timestamp: Date.now(),
            },
            (response) => {
              // chrome.runtime.lastError is set when the message channel fails.
              if (chrome.runtime.lastError) {
                resolve({
                  error: `Could not reach the background service worker: ${chrome.runtime.lastError.message}`,
                });
                return;
              }
              resolve(response ?? { error: 'No response received' });
            }
          );
        }
      );

      // Handle channel-level errors (no envelope).
      if ('error' in response && !('success' in response)) {
        setStatus('error');
        setError(response.error);
        return;
      }

      // Handle DiscoveryResponse envelope.
      if (!response.success) {
        setStatus('error');
        setError(response.error.message);
        return;
      }

      setCandidates(response.data.candidates);
      setStatus('success');
    } catch (err) {
      setStatus('error');
      setError(
        err instanceof Error ? err.message : 'An unexpected error occurred.'
      );
    }
  }, []);

  const handleReset = useCallback(() => {
    setStatus('idle');
    setError(null);
    setCandidates([]);
    setSelection({ terms: null, privacy: null });
  }, []);

  return (
    <div
      style={{
        padding: 16,
        width: 360,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        fontFamily:
          'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <h1 style={{ margin: 0, fontSize: 18 }}>Terms Analyzer</h1>
        <button
          onClick={handleReset}
          style={{
            fontSize: 11,
            padding: '2px 8px',
            cursor: 'pointer',
            color: '#6b7280',
            border: '1px solid #e5e7eb',
            borderRadius: 4,
            background: '#fff',
          }}
        >
          Reset
        </button>
      </div>

      <p style={{ margin: 0, fontSize: 13, color: '#555' }}>
        Discover Terms &amp; Privacy Policy links on the current page.
      </p>

      <button
        onClick={handleFindPolicies}
        disabled={status === 'scanning'}
        style={{
          padding: '8px 14px',
          fontSize: 14,
          fontWeight: 600,
          cursor: status === 'scanning' ? 'not-allowed' : 'pointer',
          background: status === 'scanning' ? '#9ca3af' : '#2563eb',
          color: '#fff',
          border: 'none',
          borderRadius: 6,
          opacity: status === 'scanning' ? 0.7 : 1,
        }}
      >
        {status === 'scanning' ? 'Scanning…' : 'Find Policies'}
      </button>

      {status === 'error' && error && (
        <div
          style={{
            padding: 8,
            background: '#fee2e2',
            color: '#991b1b',
            borderRadius: 6,
            fontSize: 12,
            border: '1px solid #fecaca',
          }}
        >
          {error}
        </div>
      )}

      {status === 'success' && (
        <>
          <div style={{ fontWeight: 600, fontSize: 13, color: '#374151' }}>
            Results &mdash; select one candidate per type
          </div>

          <PolicyList
            label="Privacy Policy"
            candidates={privacyCandidates}
            selectedUrl={selection.privacy}
            onSelect={handleSelect}
          />

          <PolicyList
            label="Terms &amp; Conditions"
            candidates={termsCandidates}
            selectedUrl={selection.terms}
            onSelect={handleSelect}
          />

          {(privacyCandidates.length === 0 && termsCandidates.length === 0) && (
            <div style={{ padding: 10, color: '#6b7280', fontSize: 12 }}>
              No policy-link candidates were detected on this page.
            </div>
          )}
        </>
      )}

      {status === 'idle' && (
        <div style={{ padding: 10, color: '#6b7280', fontSize: 12 }}>
          Click "Find Policies" to scan the current page.
        </div>
      )}

      <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #e5e7eb' }}>
        <p style={{ margin: 0, fontSize: 11, color: '#9ca3af' }}>
          Confidence is a heuristic indicator, not a probability. You remain in
          control of which candidate (if any) to use.
        </p>
      </div>
    </div>
  );
}

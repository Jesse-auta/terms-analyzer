export type MessageType =
  | 'POPUP_PING'
  | 'POPUP_FIND_POLICIES'
  | 'CONTENT_POLICIES_FOUND'
  | 'CONTENT_ERROR';

export interface BaseMessage<T extends MessageType = MessageType> {
  type: T;
  source: 'popup' | 'content' | 'background';
  timestamp: number;
}

export interface PopupPingMessage extends BaseMessage<'POPUP_PING'> {
  type: 'POPUP_PING';
}

export interface PopupFindPoliciesMessage extends BaseMessage<'POPUP_FIND_POLICIES'> {
  type: 'POPUP_FIND_POLICIES';
}

export interface ContentPoliciesFoundMessage extends BaseMessage<'CONTENT_POLICIES_FOUND'> {
  type: 'CONTENT_POLICIES_FOUND';
  candidates: PolicyCandidate[];
}

export interface ContentErrorMessage extends BaseMessage<'CONTENT_ERROR'> {
  type: 'CONTENT_ERROR';
  error: string;
}

export type ExtensionMessage =
  | PopupPingMessage
  | PopupFindPoliciesMessage
  | ContentPoliciesFoundMessage
  | ContentErrorMessage;

/**
 * A discovered policy link candidate with a confidence score and explanation.
 *
 * Confidence is a heuristic score from 0 to 100 based on link text, URL
 * pattern and surrounding context. It is NOT a statistically validated
 * probability and must not be presented as one.
 */
export interface PolicyCandidate {
  /** 'terms' or 'privacy'. */
  type: 'terms' | 'privacy';
  /** Absolute URL of the policy document. */
  url: string;
  /** Visible link text. */
  text: string;
  /** Heuristic confidence score, 0-100. Higher = stronger match indicators. */
  confidence: number;
  /** Human-readable explanation of why this link was flagged. */
  explanation: string;
  /** True if the link points to a different hostname than the current page. */
  isExternal: boolean;
}

// ---------------------------------------------------------------------------
// Response envelopes (content script → background → popup)
//
// Every discovery response follows a consistent success/failure envelope.
// Success: { success: true, data: { candidates: PolicyCandidate[] } }
// Failure: { success: false, error: { code: string; message: string } }
// ---------------------------------------------------------------------------

export interface DiscoveryResponseSuccess {
  success: true;
  data: { candidates: PolicyCandidate[] };
}

export interface DiscoveryResponseError {
  success: false;
  error: {
    code: string;
    message: string;
  };
}

export type DiscoveryResponse = DiscoveryResponseSuccess | DiscoveryResponseError;

export function isDiscoveryResponse(
  message: unknown
): message is DiscoveryResponse {
  if (
    typeof message !== 'object' ||
    message === null ||
    typeof (message as { success: unknown }).success !== 'boolean'
  ) {
    return false;
  }

  const { success } = message as { success: boolean };

  if (success) {
    const data = (message as DiscoveryResponseSuccess).data;
    return (
      typeof data === 'object' &&
      data !== null &&
      Array.isArray((data as { candidates: unknown }).candidates)
    );
  }

  const error = (message as DiscoveryResponseError).error;
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { code: unknown }).code === 'string' &&
    typeof (error as { message: unknown }).message === 'string'
  );
}

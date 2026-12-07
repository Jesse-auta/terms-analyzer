import type {
  DiscoveryResponse,
  ExtensionMessage,
  PolicyCandidate,
} from '@/shared/messages/message-types';
import { discoverPolicies } from './discovery-engine';

// ---------------------------------------------------------------------------
// Content script for the Terms Analyzer extension.
//
// Scans the current page for likely Terms and Privacy Policy links and
// reports them back to the popup via the background service worker.
//
// All discovery logic lives in discovery-engine.ts so it can be unit-tested
// without a browser DOM.
// ---------------------------------------------------------------------------

chrome.runtime.onMessage.addListener(
  (message: unknown, _sender, sendResponse) => {
    if (!isExtensionMessage(message)) {
      sendResponse({
        success: false,
        error: { code: 'INVALID_REQUEST', message: 'Invalid message format' },
      });
      return;
    }

    if (message.source !== 'popup') {
      sendResponse({
        success: false,
        error: {
          code: 'UNEXPECTED_SOURCE',
          message: 'Unexpected message source',
        },
      });
      return;
    }

    if (message.type !== 'POPUP_FIND_POLICIES') {
      sendResponse({
        success: false,
        error: {
          code: 'UNSUPPORTED_MESSAGE',
          message: 'Unsupported message type',
        },
      });
      return;
    }

    try {
      const anchors = Array.from(
        document.querySelectorAll('a[href]')
      ) as HTMLAnchorElement[];
      const candidates: PolicyCandidate[] = discoverPolicies(
        anchors,
        window.location.hostname
      );

      const response: DiscoveryResponse = {
        success: true,
        data: { candidates },
      };
      sendResponse(response);
    } catch (err) {
      const response: DiscoveryResponse = {
        success: false,
        error: {
          code: 'DISCOVERY_ERROR',
          message: err instanceof Error ? err.message : String(err),
        },
      };
      sendResponse(response);
    }
  }
);

function isExtensionMessage(message: unknown): message is ExtensionMessage {
  return (
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    'source' in message &&
    'timestamp' in message
  );
}

console.log('[Terms Analyzer] Content script loaded.');

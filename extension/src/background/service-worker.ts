import {
  isDiscoveryResponse,
  type DiscoveryResponse,
  type ExtensionMessage,
  type PolicyCandidate,
} from '@/shared/messages/message-types';

// Background service worker for the Terms Analyzer extension.
//
// Message routing (least-privilege, no broad host permissions):
//
//   Popup --chrome.runtime.sendMessage--> Background
//   Background --chrome.tabs.sendMessage--> Content Script (active tab)
//   Content Script --chrome.tabs.sendMessage response--> Background
//   Background --sendResponse--> Popup
//
// The background worker never reads page content directly; it only relays
// typed messages between the popup and the active tab's content worker.
//
// All responses follow a consistent DiscoveryResponse envelope:
//   Success: { success: true, data: { candidates: PolicyCandidate[] } }
//   Failure: { success: false, error: { code: string; message: string } }

chrome.runtime.onInstalled.addListener(() => {
  console.log('[Terms Analyzer] Service worker installed.');
});

function isExtensionMessage(message: unknown): message is ExtensionMessage {
  return (
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    'source' in message &&
    'timestamp' in message
  );
}

function failureResponse(
  code: string,
  message: string
): DiscoveryResponse {
  return { success: false, error: { code, message } };
}

chrome.runtime.onMessage.addListener(
  (message: unknown, sender, sendResponse) => {
    // Only accept typed messages originating from the popup.
    if (!isExtensionMessage(message) || message.source !== 'popup') {
      sendResponse(failureResponse('INVALID_REQUEST', 'Invalid or unexpected message'));
      return true;
    }

    // POPUP_FIND_POLICIES: forward to the active tab's content script.
    if (message.type === 'POPUP_FIND_POLICIES') {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        // Handle query errors gracefully.
        if (chrome.runtime.lastError) {
          sendResponse(
            failureResponse(
              'TAB_QUERY_ERROR',
              `Unable to query tabs: ${chrome.runtime.lastError.message}`
            )
          );
          return;
        }

        const tab = tabs[0];
        if (!tab?.id) {
          sendResponse(failureResponse('NO_ACTIVE_TAB', 'No active tab found'));
          return;
        }

        // Restricted pages (chrome://, extension://, etc.) cannot run content
        // scripts. tabs.sendMessage will surface runtime.lastError in that case.
        chrome.tabs.sendMessage(tab.id, message, (response: unknown) => {
          if (chrome.runtime.lastError) {
            sendResponse(
              failureResponse(
                'CONTENT_SCRIPT_UNAVAILABLE',
                'Could not reach the page content script. This page may be ' +
                  'restricted (e.g. chrome:// or extension://) or the content ' +
                  'script may not have loaded.'
              )
            );
            return;
          }

          if (!isDiscoveryResponse(response)) {
            sendResponse(
              failureResponse(
                'INVALID_RESPONSE',
                'Invalid response from content script'
              )
            );
            return;
          }

          // Relay the content script's structured response back to the popup.
          sendResponse(response);
        });
      });
      return true; // keep the response channel open for async tabs.sendMessage
    }

    sendResponse(failureResponse('UNSUPPORTED_MESSAGE', 'Unsupported message type'));
    return true;
  }
);

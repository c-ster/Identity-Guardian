

// This will store PII results per tab ID
const piiResultsStore = {};

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'piiDetected') {
    const tabId = sender.tab.id;
    piiResultsStore[tabId] = request.data;


  } else if (request.action === 'getPiiResults') {
    const tabId = request.tabId;
    sendResponse(piiResultsStore[tabId] || []);
  }
  // Keep the message channel open for async response
  return true;
});

// Clear stored data when a tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  delete piiResultsStore[tabId];

});

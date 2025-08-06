import { detectPii } from './core/detectionEngine.js';

console.log('Privacy Guardian content script loaded and ready to scan.');

// Function to scan all text areas and input fields
async function scanForPii() {
  const textFields = document.querySelectorAll('textarea, input[type="text"], [contenteditable="true"]');
  
  for (const field of textFields) {
    const text = field.isContentEditable ? field.innerText : field.value;
    if (text) {
      const piiResults = await detectPii(text);
      // Send results to the background script
      chrome.runtime.sendMessage({ action: 'piiDetected', data: piiResults });

      if (piiResults.length > 0) {
        console.warn('PII Detected:', piiResults);
        // In the future, we will add a visual warning here.
        field.style.border = '2px solid red';
      } else {
        field.style.border = ''; // Reset border if no PII is found
      }
    }
  }
}

// Run the scanner when the page loads
scanForPii();

// TODO: Add listeners for dynamic content changes to re-scan fields.

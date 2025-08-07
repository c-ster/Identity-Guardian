import { detectPii } from './core/detectionEngine.js';
import styles from './styles.css';

// Inject styles into the page
const styleSheet = document.createElement('style');
styleSheet.innerText = styles;
document.head.appendChild(styleSheet);

// --- Main scanning and UI functions ---

// Scans a field for PII and updates the UI accordingly
async function scanField(field) {
  // Ensure we don't scan a field that is part of our own UI
  if (field.closest('.pg-tooltip')) return;

  const text = field.isContentEditable ? field.innerText : field.value;
  const piiResults = text ? await detectPii(text) : [];

  // Store results on the element for later use by the tooltip
  field.piiResults = piiResults;

  // If the extension is reloaded, its context becomes invalid. Check if the context
  // is still valid before sending a message to avoid errors.
  if (chrome.runtime && chrome.runtime.id) {
    chrome.runtime.sendMessage({ action: 'piiDetected', data: piiResults });
  }
  updateWarningIcon(field, piiResults.length > 0);
}

// Creates or removes the warning icon next to a field
function updateWarningIcon(field, show) {
  // The icon is now a sibling, not in a wrapper.
  let icon = field.nextElementSibling;
  if (!icon || !icon.classList.contains('pg-warning-icon')) {
    icon = null;
  }

  if (show) {
    const parent = field.parentNode;
    if (!parent) return;

    // Ensure the parent can contain a positioned element.
    if (window.getComputedStyle(parent).position === 'static') {
      parent.style.position = 'relative';
    }

    if (!icon) {
      icon = document.createElement('span');
      icon.className = 'pg-warning-icon';
      icon.innerHTML = '⚠️';
      icon.style.cssText = `
        position: absolute;
        right: 10px;
        top: 50%;
        transform: translateY(-50%);
        cursor: pointer;
        font-size: 18px;
        z-index: 1000;
      `;
      icon.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleTooltip(field, icon);
      });
      // Insert the icon as the next sibling to the field.
      field.parentNode.insertBefore(icon, field.nextSibling);
    }
    icon.style.display = 'inline-block';
  } else {
    if (icon) {
      icon.style.display = 'none';
    }
  }
}

// Shows or hides the redaction tooltip
function toggleTooltip(field, icon) {
  closeAllTooltips(icon); // Close other tooltips
  let tooltip = icon.nextElementSibling;

  if (tooltip && tooltip.classList.contains('pg-tooltip')) {
    tooltip.remove();
  } else {
    tooltip = document.createElement('div');
    tooltip.className = 'pg-tooltip';
    tooltip.innerHTML = '<button class="pg-redact-button">Redact All</button>';
    tooltip.addEventListener('click', (e) => e.stopPropagation()); // Prevent closing when clicking inside
    
    tooltip.querySelector('.pg-redact-button').addEventListener('click', () => {
      redactPii(field);
    });
    // Insert the tooltip into the DOM right after the icon.
    icon.parentNode.insertBefore(tooltip, icon.nextSibling);
  }
}

// Replaces detected PII with [REDACTED]
function redactPii(field) {
  let text = field.isContentEditable ? field.innerText : field.value;
  const piiToRedact = (field.piiResults || []).sort((a, b) => b.index - a.index);

  if (piiToRedact.length === 0) return;

  piiToRedact.forEach(pii => {
    text = text.substring(0, pii.index) + '[REDACTED]' + text.substring(pii.index + pii.length);
  });

  if (field.isContentEditable) {
    field.innerText = text;
  } else {
    field.value = text;
  }

  // Re-scan to confirm redaction and hide icon
  scanField(field);
}

// --- Helper and initialization functions ---

// Closes all open tooltips, optionally skipping one associated with a given icon.
function closeAllTooltips(exceptForIcon = null) {
  document.querySelectorAll('.pg-tooltip').forEach(tooltip => {
    // If there's an icon to skip, check if the tooltip is its sibling.
    if (exceptForIcon && exceptForIcon.nextElementSibling === tooltip) {
      return; // Skip closing this specific tooltip.
    }
    tooltip.remove();
  });
}

// Processes a field by scanning it and attaching an input listener.
function processField(field) {
  // Check if the field has already been processed to avoid duplicate listeners.
  if (field.isPrivacyGuardianProcessed) return;

  scanField(field);
  field.addEventListener('input', () => scanField(field));
  field.isPrivacyGuardianProcessed = true;
}

// Initial page scan and setup
function initialize() {
  // Process all existing fields on the page.
  document.querySelectorAll('textarea, input[type="text"], [contenteditable="true"]').forEach(processField);

  // Add a global click listener to close tooltips.
  document.addEventListener('click', () => closeAllTooltips());

  // --- MutationObserver to handle dynamically added fields ---
  const observer = new MutationObserver((mutationsList) => {
    for (const mutation of mutationsList) {
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach(node => {
          if (node.nodeType === 1) { // Ensure it's an element
            // If the added node is a field itself, process it.
            if (node.matches('textarea, input[type="text"], [contenteditable="true"]')) {
              processField(node);
            }
            // Find any new fields within the added node and process them.
            node.querySelectorAll('textarea, input[type="text"], [contenteditable="true"]').forEach(processField);
          }
        });
      }
    }
  });

  // Start observing the document body for added nodes and their descendants.
  observer.observe(document.body, { childList: true, subtree: true });
}

initialize();

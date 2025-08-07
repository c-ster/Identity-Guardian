import { detectPii } from './core/detectionEngine.js';
import styles from './styles.css';

// Inject styles into the page
const styleSheet = document.createElement('style');
styleSheet.innerText = styles;
document.head.appendChild(styleSheet);

// --- Main scanning and UI functions ---

// Scans a field for PII and updates the UI accordingly
async function scanField(field) {
  const text = field.isContentEditable ? field.innerText : field.value;
  const piiResults = text ? await detectPii(text) : [];
  
  // Store results on the element for later use by the tooltip
  field.piiResults = piiResults;
  
  chrome.runtime.sendMessage({ action: 'piiDetected', data: piiResults });
  updateWarningIcon(field, piiResults.length > 0);
}

// Creates or removes the warning icon next to a field
function updateWarningIcon(field, show) {
  const wrapper = ensureWrapper(field);
  let icon = wrapper.querySelector('.pg-warning-icon');

  if (show) {
    if (!icon) {
      icon = document.createElement('div');
      icon.className = 'pg-warning-icon';
      icon.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleTooltip(field, wrapper);
      });
      wrapper.appendChild(icon);
    }
  } else {
    if (icon) icon.remove();
    // Also remove tooltip if it exists
    const tooltip = wrapper.querySelector('.pg-tooltip');
    if (tooltip) tooltip.remove();
  }
}

// Shows or hides the redaction tooltip
function toggleTooltip(field, wrapper) {
  closeAllTooltips(wrapper); // Close other tooltips
  let tooltip = wrapper.querySelector('.pg-tooltip');

  if (tooltip) {
    tooltip.remove();
  } else {
    tooltip = document.createElement('div');
    tooltip.className = 'pg-tooltip';
    tooltip.innerHTML = '<button class="pg-redact-button">Redact All</button>';
    tooltip.addEventListener('click', (e) => e.stopPropagation()); // Prevent closing when clicking inside
    
    tooltip.querySelector('.pg-redact-button').addEventListener('click', () => {
      redactPii(field);
    });
    wrapper.appendChild(tooltip);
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

// Ensures a field is wrapped for icon positioning
function ensureWrapper(field) {
  if (field.closest('.pg-input-wrapper')) {
    return field.closest('.pg-input-wrapper');
  }
  const wrapper = document.createElement('div');
  wrapper.className = 'pg-input-wrapper';
  field.parentNode.insertBefore(wrapper, field);
  wrapper.appendChild(field);
  return wrapper;
}

// Closes all open tooltips, optionally skipping one
function closeAllTooltips(exceptForWrapper = null) {
  document.querySelectorAll('.pg-tooltip').forEach(tooltip => {
    if (!exceptForWrapper || !exceptForWrapper.contains(tooltip)) {
      tooltip.remove();
    }
  });
}

// Initial page scan and setup
function initialize() {
  const textFields = document.querySelectorAll('textarea, input[type="text"], [contenteditable="true"]');
  textFields.forEach(field => {
    scanField(field);
    field.addEventListener('input', () => scanField(field));
  });
  // Add a global click listener to close tooltips
  document.addEventListener('click', () => closeAllTooltips());
  // TODO: Use a MutationObserver to detect dynamically added fields
}

initialize();

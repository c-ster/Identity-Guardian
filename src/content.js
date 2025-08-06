import { detectPii } from './core/detectionEngine.js';
import styles from './styles.css';

// Inject styles into the page
const styleSheet = document.createElement('style');
styleSheet.innerText = styles;
document.head.appendChild(styleSheet);

// Function to scan a single field
async function scanField(field) {
  const text = field.isContentEditable ? field.innerText : field.value;
  if (!text) return;

  const piiResults = await detectPii(text);
  chrome.runtime.sendMessage({ action: 'piiDetected', data: piiResults });

  updateWarningIcon(field, piiResults.length > 0);
}

// Function to add or remove the warning icon
function updateWarningIcon(field, show) {
  let wrapper = field.closest('.pg-input-wrapper');
  if (!wrapper) {
    wrapper = document.createElement('div');
    wrapper.className = 'pg-input-wrapper';
    field.parentNode.insertBefore(wrapper, field);
    wrapper.appendChild(field);
  }

  let icon = wrapper.querySelector('.pg-warning-icon');
  if (show) {
    if (!icon) {
      icon = document.createElement('div');
      icon.className = 'pg-warning-icon';
      wrapper.appendChild(icon);
      // TODO: Add click listener for redaction options
    }
  } else {
    if (icon) {
      icon.remove();
    }
  }
}

// Scan all fields on the page initially
function initialScan() {
  const textFields = document.querySelectorAll('textarea, input[type="text"], [contenteditable="true"]');
  textFields.forEach(field => {
    scanField(field);
    // Add event listeners to re-scan on input
    field.addEventListener('input', () => scanField(field));
  });
}

initialScan();

// TODO: Use a MutationObserver to detect dynamically added fields.

document.addEventListener('DOMContentLoaded', () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const activeTab = tabs[0];
    if (activeTab) {
      chrome.runtime.sendMessage({ action: 'getPiiResults', tabId: activeTab.id }, (response) => {
        const piiResultsDiv = document.getElementById('pii-results');
        if (response && response.length > 0) {
          piiResultsDiv.innerHTML = '<h3>Detected PII:</h3>';
          const list = document.createElement('ul');
          response.forEach(pii => {
            const listItem = document.createElement('li');
            listItem.textContent = `${pii.type}: ${pii.value}`;
            list.appendChild(listItem);
          });
          piiResultsDiv.appendChild(list);
        } else {
          piiResultsDiv.innerHTML = '<p>No PII detected on this page.</p>';
        }
      });
    }
  });
});

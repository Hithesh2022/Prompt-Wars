// apps/extension/background.js

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'ANALYZE_AUDIO') {
    // In a real application, we would send the actual audio blob.
    // For this prototype, we'll simulate the upload to our Localhost API.
    fetch('http://localhost:3000/api/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        media_type: 'audio',
        // Creating some randomized dynamic inputs to simulate real usage
        transcript: Math.random() > 0.5 ? "Hey I need money urgently" : "Can you confirm the meeting time?",
        source: sender.tab?.url || "unknown"
      })
    })
    .then(response => response.json())
    .then(data => {
      sendResponse({ success: true, data });
    })
    .catch(error => {
      console.error("TruthShield API Error:", error);
      sendResponse({ success: false, error: error.message });
    });

    // Return true to indicate we wish to send a response asynchronously
    return true; 
  }
});

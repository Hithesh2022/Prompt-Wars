// apps/extension/popup/popup.js

document.addEventListener('DOMContentLoaded', () => {
  const analyzeBtn = document.getElementById('analyze-btn');
  const resultBox = document.getElementById('result-box');
  const resRisk = document.getElementById('res-risk');
  const resExpl = document.getElementById('res-expl');
  const tabStatus = document.getElementById('tab-status');

  analyzeBtn.addEventListener('click', () => {
    analyzeBtn.innerText = 'Analyzing Audio...';
    analyzeBtn.disabled = true;
    
    // Communicate with background to hit backend
    chrome.runtime.sendMessage({ action: 'ANALYZE_AUDIO' }, (response) => {
      analyzeBtn.innerText = 'Analyze This Tab';
      analyzeBtn.disabled = false;
      
      if (chrome.runtime.lastError || !response || !response.success) {
        resultBox.style.display = 'block';
        resRisk.innerText = 'Connection Error';
        resExpl.innerText = 'Ensure your TruthShield Next.js backend is running on localhost:3000';
        return;
      }

      const data = response.data;
      resultBox.style.display = 'block';
      resRisk.innerText = data.risk_level + ` (${Math.round(data.fake_probability * 100)}% Fake)`;
      
      if (data.risk_level.toLowerCase().includes('high') || data.risk_level.toLowerCase().includes('fake')) {
        resRisk.style.color = '#ef4444';
        tabStatus.innerText = 'Threat Detected';
        tabStatus.style.color = '#ef4444';
        resultBox.style.background = 'rgba(239, 68, 68, 0.1)';
        resultBox.style.border = '1px solid rgba(239, 68, 68, 0.2)';
      } else if (data.risk_level.toLowerCase().includes('suspicious')) {
        resRisk.style.color = '#f59e0b';
        tabStatus.innerText = 'Suspicious';
        tabStatus.style.color = '#f59e0b';
        resultBox.style.background = 'rgba(245, 158, 11, 0.1)';
        resultBox.style.border = '1px solid rgba(245, 158, 11, 0.2)';
      } else {
        resRisk.style.color = '#10b981';
        tabStatus.innerText = 'Safe';
        tabStatus.style.color = '#10b981';
        resultBox.style.background = 'rgba(16, 185, 129, 0.1)';
        resultBox.style.border = '1px solid rgba(16, 185, 129, 0.2)';
      }

      resExpl.innerText = data.explanation;
    });
  });

  // Basic check on load
  setTimeout(() => {
    if (tabStatus.innerText === 'Scanning...') {
      tabStatus.innerText = 'Ready to Analyze';
      tabStatus.style.color = '#f8fafc';
    }
  }, 800);
});

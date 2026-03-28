// apps/extension/content.js

(function() {
  if (document.getElementById('truthshield-overlay')) return;

  const overlay = document.createElement('div');
  overlay.id = 'truthshield-overlay';
  document.body.appendChild(overlay);

  const button = document.createElement('button');
  button.id = 'truthshield-button';
  button.innerHTML = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
    <span>TruthShield: Analyze Call</span>
  `;
  overlay.appendChild(button);

  const resultContainer = document.createElement('div');
  resultContainer.id = 'truthshield-result';
  resultContainer.innerHTML = `
    <div class="ts-header">
      <span>Analysis Complete</span>
      <button class="ts-close">&times;</button>
    </div>
    <div style="display: flex; align-items: center; justify-content: space-between;">
      <div class="ts-title ts-tag" id="ts-risk-tag">Analyzing...</div>
      <div style="font-size: 14px; font-weight: 600; color: white;" id="ts-confidence">--%</div>
    </div>
    <div class="ts-explanation" id="ts-explanation">Waiting for audio sample...</div>
    <div class="ts-action" id="ts-action">...</div>
  `;
  overlay.appendChild(resultContainer);

  const closeBtn = resultContainer.querySelector('.ts-close');
  closeBtn.addEventListener('click', () => {
    resultContainer.classList.remove('show');
  });

  let isRecording = false;

  button.addEventListener('click', async () => {
    if (isRecording) return;
    isRecording = true;
    
    // UI Update
    button.classList.add('recording');
    button.querySelector('span').innerText = 'Analyzing Audio...';
    resultContainer.classList.remove('show');

    // Simulate requesting mic access and recording for 3 seconds
    try {
      // Prompt user for mic
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Keep it open for 3 seconds to signify processing
      setTimeout(() => {
        stream.getTracks().forEach(track => track.stop());
        
        // Send message to background script to perform analysis
        chrome.runtime.sendMessage({ action: 'ANALYZE_AUDIO' }, (response) => {
          isRecording = false;
          button.classList.remove('recording');
          button.querySelector('span').innerText = 'TruthShield: Analyze Call';
          
          if (response && response.success) {
            showResult(response.data);
          } else {
            showResult({
              risk_level: 'Error',
              explanation: 'Could not connect to TruthShield Backend.',
              recommended_action: 'Ensure Next.js is running on localhost:3000.',
              fake_probability: 0
            }, true);
          }
        });
      }, 3000);

    } catch (err) {
      console.error('TruthShield: Microphone access denied', err);
      isRecording = false;
      button.classList.remove('recording');
      button.querySelector('span').innerText = 'TruthShield: Analyze Call';
      
      showResult({
        risk_level: 'Error',
        explanation: 'Microphone access is required to analyze calls from the page.',
        recommended_action: 'Allow microphone access.',
        fake_probability: 0
      }, true);
    }
  });

  function showResult(data, isError = false) {
    resultContainer.classList.add('show');
    
    const tag = document.getElementById('ts-risk-tag');
    const conf = document.getElementById('ts-confidence');
    const expl = document.getElementById('ts-explanation');
    const action = document.getElementById('ts-action');

    // Reset classes
    tag.className = 'ts-title ts-tag';
    
    if (isError) {
      tag.classList.add('ts-danger');
      tag.innerText = 'Error';
    } else {
      const risk = data.risk_level.toLowerCase();
      if (risk.includes('high') || risk.includes('fake')) {
        tag.classList.add('ts-danger');
      } else if (risk.includes('suspicious')) {
        tag.classList.add('ts-suspicious');
      } else {
        tag.classList.add('ts-safe');
      }
      tag.innerText = data.risk_level;
      conf.innerText = Math.round(data.fake_probability * 100) + '% Fake Prob';
    }

    expl.innerText = data.explanation;
    action.innerText = data.recommended_action;
  }
})();

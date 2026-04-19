let currentTabId = null;

function calculateRiskScore(patterns) {
  if (!patterns || patterns.length === 0) return { score: 0, label: "LOW RISK", color: "low" };
  const score = Math.min(100, 25 + patterns.length * 18);
  if (score < 40) return { score, label: "LOW RISK", color: "low" };
  if (score < 70) return { score, label: "MEDIUM RISK", color: "medium" };
  return { score, label: "HIGH RISK", color: "high" };
}

function updateUI(patterns) {
  const { score, label, color } = calculateRiskScore(patterns);
  
  document.getElementById('risk-score').textContent = score;
  document.getElementById('risk-score').className = `risk-score ${color}`;
  document.getElementById('risk-label').textContent = label;
  document.getElementById('risk-label').className = `risk-label ${color}`;

  const listEl = document.getElementById('pattern-list');
  listEl.innerHTML = '';

  if (patterns.length === 0) {
    listEl.innerHTML = `<li style="border-left-color:#22c55e;color:#86efac;">✅ No dark patterns detected on this page.</li>`;
  } else {
    patterns.forEach(p => {
      const li = document.createElement('li');
      li.innerHTML = `
        <strong>${p.pattern_type}</strong>
        <p style="margin:4px 0 0 0;font-size:13px;opacity:0.9;">${p.explanation}</p>
        <small style="display:block;margin-top:6px;color:#64748b;">“${p.original_text}”</small>
      `;
      listEl.appendChild(li);
    });
  }

  document.getElementById('results').classList.remove('hidden');
}

async function scanPage() {
  const btn = document.getElementById('scan-btn');
  const status = document.getElementById('status');
  
  btn.disabled = true;
  btn.textContent = '🔄 Scanning...';
  status.textContent = 'Analyzing page with AI...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTabId = tab.id;

    // Send message to content script (already injected via content_scripts)
    const response = await chrome.tabs.sendMessage(tab.id, { action: "scanDarkPatterns" });

    if (response && response.success) {
      updateUI(response.patterns);
      status.textContent = `✅ Found ${response.patterns.length} pattern(s)`;
    } else {
      status.textContent = '❌ No response from content script';
    }
  } catch (err) {
    console.error(err);
    status.innerHTML = `❌ <strong>Backend not reachable</strong><br>Make sure Flask server is running on http://127.0.0.1:5000`;
  } finally {
    btn.disabled = false;
    btn.textContent = '🔍 Scan Current Page';
  }
}

// Initialize
document.getElementById('scan-btn').addEventListener('click', scanPage);

// Show initial state
document.getElementById('risk-score').textContent = '—';
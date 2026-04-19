// Safe text node highlighter
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightPattern(text, info) {
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    { acceptNode: node => {
      const parent = node.parentNode;
      if (parent.tagName === 'SCRIPT' || parent.tagName === 'STYLE') return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }},
    false
  );

  const nodesToProcess = [];
  let node;
  while ((node = walker.nextNode())) {
    if (node.textContent.includes(text)) nodesToProcess.push(node);
  }

  nodesToProcess.forEach(textNode => {
    const fragment = document.createDocumentFragment();
    let lastIndex = 0;
    const regex = new RegExp(escapeRegExp(text), 'gi');
    let match;

    while ((match = regex.exec(textNode.textContent)) !== null) {
      // Text before match
      if (match.index > lastIndex) {
        fragment.appendChild(document.createTextNode(
          textNode.textContent.slice(lastIndex, match.index)
        ));
      }

      // Highlight span
      const span = document.createElement('span');
      span.className = 'dark-pattern-highlight';
      span.style.cssText = `
        border: 3px solid #ef4444 !important;
        background: rgba(239, 68, 68, 0.15) !important;
        border-radius: 3px;
        padding: 2px 1px;
        position: relative;
        cursor: help;
      `;
      span.title = `${info.pattern_type}\n\n${info.explanation}`;
      span.textContent = match[0];
      fragment.appendChild(span);

      lastIndex = regex.lastIndex;
    }

    // Remaining text
    if (lastIndex < textNode.textContent.length) {
      fragment.appendChild(document.createTextNode(
        textNode.textContent.slice(lastIndex)
      ));
    }

    textNode.parentNode.replaceChild(fragment, textNode);
  });
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "scanDarkPatterns") {
    (async () => {
      try {
        // 1. Scrape visible text only
        const visibleText = document.body.innerText || document.documentElement.innerText || "";

        // 2. Send to local Flask backend
        const res = await fetch("http://127.0.0.1:5000/api/scan-dark-patterns", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: visibleText })
        });

        if (!res.ok) throw new Error("Backend error");

        const data = await res.json();

        if (data.success && data.patterns && data.patterns.length > 0) {
          // 3. Highlight every detected pattern
          data.patterns.forEach(pattern => {
            if (pattern.original_text && pattern.original_text.trim()) {
              highlightPattern(pattern.original_text.trim(), pattern);
            }
          });
        }

        // Return results to popup
        sendResponse({
          success: true,
          patterns: data.patterns || []
        });
      } catch (err) {
        console.error("Content script error:", err);
        sendResponse({ success: false, error: err.message });
      }
    })();

    return true; // Keep message channel open for async response
  }
});
document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.getElementById("enableToggle");
  const countEl = document.getElementById("totalCount");
  const progressBar = document.getElementById("progressBar");
  const triggerBtn = document.getElementById("triggerBtn");

  // Load initial settings and count from storage
  chrome.storage.local.get(["enabled", "replacedCount"], (result) => {
    const isEnabled = result.enabled !== false; // Default to true if undefined
    const totalCount = result.replacedCount || 0;

    toggle.checked = isEnabled;
    animateCount(totalCount);
  });

  // Handle active/inactive toggle
  toggle.addEventListener("change", (e) => {
    chrome.storage.local.set({ enabled: e.target.checked });
  });

  // Handle manual "Purr-ify" button click
  triggerBtn.addEventListener("click", () => {
    // If disabled, toggle it back on automatically
    if (!toggle.checked) {
      toggle.checked = true;
      chrome.storage.local.set({ enabled: true });
    }

    // Query active tab and send message to trigger replacement
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].id) {
        chrome.tabs.sendMessage(tabs[0].id, { action: "triggerPurrify" }, (response) => {
          // Ignore connection errors if script isn't loaded on tab yet
          if (chrome.runtime.lastError) {
            console.warn("Could not communicate with content script: ", chrome.runtime.lastError.message);
          }
        });
      }
    });

    // Provide micro-animation feedback on click
    triggerBtn.textContent = "Purring... 🐾";
    setTimeout(() => {
      triggerBtn.textContent = "Purr-ify This Page";
    }, 800);
  });

  // Watch for storage count updates from background script in real-time
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.replacedCount) {
      const newCount = changes.replacedCount.newValue || 0;
      countEl.textContent = newCount.toLocaleString();
      updateProgressBar(newCount);
    }
  });

  // Smooth animation for counting up
  function animateCount(target) {
    let start = 0;
    const duration = 800; // milliseconds
    const startTime = performance.now();

    function update(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Easing: easeOutQuad
      const ease = progress * (2 - progress);
      const currentCount = Math.floor(ease * target);
      
      countEl.textContent = currentCount.toLocaleString();
      updateProgressBar(currentCount);

      if (progress < 1) {
        requestAnimationFrame(update);
      } else {
        countEl.textContent = target.toLocaleString();
      }
    }

    requestAnimationFrame(update);
  }

  // Updates the decorative progress bar relative to milestones
  function updateProgressBar(count) {
    // Determine target milestone dynamically (e.g. 100, 1000, 10000, etc.)
    const milestone = Math.max(100, Math.pow(10, Math.floor(Math.log10(count || 1)) + 1));
    const percentage = Math.min((count / milestone) * 100, 100);
    progressBar.style.width = `${percentage}%`;
  }
});

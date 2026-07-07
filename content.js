let observer = null;
let replacedBatchCount = 0;
let batchTimeout = null;

// Batch updates to storage to avoid over-writing and keep extension fast
function reportReplacements(count) {
  replacedBatchCount += count;
  if (batchTimeout) clearTimeout(batchTimeout);
  batchTimeout = setTimeout(() => {
    chrome.runtime.sendMessage({ action: "incrementCount", count: replacedBatchCount });
    replacedBatchCount = 0;
  }, 500);
}

function replaceImage(img) {
  // Prevent infinite loops or double processing
  if (img.dataset.catProcessing === "true") return;

  const width = parseInt(img.getAttribute("width") || img.style.width || "100");
  const height = parseInt(img.getAttribute("height") || img.style.height || "100");
  if (width > 0 && width < 16 && height > 0 && height < 16) {
    return; // Skip tracking pixels or very tiny icons
  }

  img.dataset.catProcessing = "true";

  // Store original src & srcset if not already present
  if (!img.dataset.originalSrc) {
    img.dataset.originalSrc = img.src || img.getAttribute("src") || "";
  }
  if (img.hasAttribute("srcset") && !img.dataset.originalSrcset) {
    img.dataset.originalSrcset = img.getAttribute("srcset") || "";
  }

  // Strip srcset to ensure browser loads our cat src
  if (img.hasAttribute("srcset")) {
    img.removeAttribute("srcset");
  }

  // Request cat image from the background script
  chrome.runtime.sendMessage({ action: "getCatImage" }, (response) => {
    img.dataset.catProcessing = "false";
    if (response && response.url) {
      chrome.storage.local.get(["enabled"], (result) => {
        if (result.enabled) {
          img.dataset.catReplaced = "true";
          img.dataset.catUrl = response.url;
          img.src = response.url;

          // If nested inside a <picture> element, disable other sources
          const parent = img.parentNode;
          if (parent && parent.tagName === "PICTURE") {
            const sources = parent.querySelectorAll("source");
            sources.forEach((src) => {
              if (!src.dataset.originalSrcset) {
                src.dataset.originalSrcset = src.getAttribute("srcset") || "";
              }
              src.removeAttribute("srcset");
            });
          }

          reportReplacements(1);
        }
      });
    }
  });
}

function processAllImages() {
  const images = document.querySelectorAll("img");
  images.forEach((img) => {
    replaceImage(img);
  });
}

function restoreAllImages() {
  const images = document.querySelectorAll('img[data-cat-replaced="true"]');
  images.forEach((img) => {
    if (img.dataset.originalSrc) {
      img.src = img.dataset.originalSrc;
    }
    if (img.dataset.originalSrcset) {
      img.setAttribute("srcset", img.dataset.originalSrcset);
    } else {
      img.removeAttribute("srcset");
    }
    img.removeAttribute("data-cat-replaced");
    img.removeAttribute("data-cat-url");
    img.removeAttribute("data-cat-processing");
  });

  // Restore picture elements
  const pictureSources = document.querySelectorAll("picture source[data-original-srcset]");
  pictureSources.forEach((src) => {
    src.setAttribute("srcset", src.dataset.originalSrcset);
    src.removeAttribute("data-original-srcset");
  });
}

function startObserver() {
  if (observer) observer.disconnect();

  observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      // 1. Watch for new image tags in added elements
      if (mutation.addedNodes && mutation.addedNodes.length > 0) {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            if (node.tagName === "IMG") {
              replaceImage(node);
            } else {
              const nestedImgs = node.querySelectorAll("img");
              nestedImgs.forEach((img) => replaceImage(img));
            }
          }
        });
      }

      // 2. Watch for lazy loaded attribute changes (src/srcset rewritten by script)
      if (
        mutation.type === "attributes" &&
        (mutation.attributeName === "src" || mutation.attributeName === "srcset")
      ) {
        const target = mutation.target;
        if (target.tagName === "IMG") {
          const currentSrc = target.getAttribute("src");
          if (
            currentSrc &&
            currentSrc !== target.dataset.catUrl &&
            target.dataset.catProcessing !== "true"
          ) {
            replaceImage(target);
          }
        }
      }
    });
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["src", "srcset"]
  });
}

// Initial Run
chrome.storage.local.get(["enabled"], (result) => {
  if (result.enabled) {
    processAllImages();
    startObserver();
  }
});

// React to active/inactive settings toggle in storage
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.enabled) {
    const isEnabled = changes.enabled.newValue;
    if (isEnabled) {
      processAllImages();
      startObserver();
    } else {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      restoreAllImages();
    }
  }
});

// Listen for messages from popup (like manual trigger)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "triggerPurrify") {
    processAllImages();
    sendResponse({ success: true });
  }
  return true;
});

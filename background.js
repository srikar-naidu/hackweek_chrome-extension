const API_URL = "https://api.thecatapi.com/v1/images/search?limit=20";

// Fallback images in case of network errors or API rate limits
const FALLBACK_CATS = [
  "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1519052537078-e6302a4968d4?w=600&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1495360010541-f48722b34f7d?w=600&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1533738363-b7f9aef128ce?w=600&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1573865526739-10659fec78a5?w=600&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1478098711619-5ab0b478d6e6?w=600&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1501820488136-72669a482d14?w=600&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1511044568932-338cba0ad803?w=600&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=600&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1526336024174-e58f5cdd8e13?w=600&auto=format&fit=crop"
];

let catQueue = [];
let isFetching = false;

// Initialize storage settings
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(["enabled", "replacedCount"], (result) => {
    if (result.enabled === undefined) {
      chrome.storage.local.set({ enabled: true });
    }
    if (result.replacedCount === undefined) {
      chrome.storage.local.set({ replacedCount: 0 });
    }
  });
  fetchCatImages();
});

// Fetch images from the Cat API and populate the queue
async function fetchCatImages() {
  if (isFetching) return;
  isFetching = true;

  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error(`API returned status ${response.status}`);
    const data = await response.json();
    if (Array.isArray(data) && data.length > 0) {
      const urls = data.map((item) => item.url).filter((url) => !!url);
      catQueue = [...catQueue, ...urls];
      console.log(`Fetched ${urls.length} cat images. Current queue size: ${catQueue.length}`);
    }
  } catch (error) {
    console.error("Error fetching from Cat API:", error);
  } finally {
    isFetching = false;
  }
}

// Get a random image from the queue or fallback pool
async function getCatImage() {
  // If queue is getting low, trigger pre-fetch in the background
  if (catQueue.length < 5) {
    fetchCatImages();
  }

  if (catQueue.length > 0) {
    return catQueue.shift();
  } else {
    // If empty (e.g. offline), grab a random fallback
    const randomIndex = Math.floor(Math.random() * FALLBACK_CATS.length);
    return FALLBACK_CATS[randomIndex];
  }
}

// Listen for messages from content script or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "getCatImage") {
    getCatImage().then((url) => {
      sendResponse({ url: url });
    });
    return true; // Keep message channel open for asynchronous response
  }

  if (message.action === "incrementCount") {
    const countToIncrement = message.count || 1;
    chrome.storage.local.get(["replacedCount"], (result) => {
      const currentCount = result.replacedCount || 0;
      const newCount = currentCount + countToIncrement;
      chrome.storage.local.set({ replacedCount: newCount }, () => {
        sendResponse({ success: true, count: newCount });
      });
    });
    return true; // Keep channel open
  }
});

# Random Cat Image Replacer

This project was built for the HackWeek 2026 Competition.

## Problem Statement

Build a Chrome extension that replaces all images on a webpage with random cat images fetched from an API. Use Manifest V3 and load the extension through developer mode.

### HackWeek Requirements
* Must use Manifest V3
* Must include a video demo (provided in the `demo/` directory)

---

## Overview

A high-performance Chrome Extension that automatically replaces every image on any webpage with random cat images fetched from The Cat API. It is built using Manifest V3 standards, features a glassmorphic popup dashboard, and handles dynamic (lazy-loaded or infinite-scroll) content.

---

## Features

* **Instant Replacement:** Automatically scans and replaces all `img` tags on page load.
* **Responsive Image Handling:** Clears and overrides parent `picture` sources and image `srcset` attributes to guarantee cats are loaded at all screen sizes.
* **Dynamic DOM Observation:** Employs a `MutationObserver` to detect and replace images added dynamically (for example, lazy loading, infinite scrolling, client-side routing).
* **Centralized API Pooling:** The background service worker pre-fetches batches of cat images to bypass page-load latency and optimize network requests.
* **Popup UI Dashboard:** A dark glassmorphic popup containing:
  * A glow-animated active mode toggle switch.
  * Real-time counter of total cats spawned, complete with count-up animations.
  * A manual "Purr-ify This Page" trigger button.
* **Full Reversion:** Disabling the extension instantly restores original webpage images and source attributes without requiring a page reload.
* **Graceful Fallback:** If offline or if the API rate limit is reached, the extension falls back to a curated set of local placeholder URLs.

---

## Technology Stack

* **Core:** HTML5, Vanilla ES6+ JavaScript.
* **Styling:** Custom CSS utilizing dynamic HSL color mappings, backdrop blurs, gradients, and custom animations.
* **APIs and Standards:** Chrome Extensions API (Manifest V3), Web Storage API (`chrome.storage`), Chrome Runtime Messaging, MutationObserver API, Fetch API.
* **Asset Engine:** The Cat API (https://api.thecatapi.com).

---

## Repository Structure

```
extension/
├── manifest.json            # Extension configuration (Manifest V3 metadata, permissions, content script rules)
├── background.js            # Background Service Worker (API fetching pool, caching, stats tracking)
├── content.js               # Content Script (DOM scanner, replacement engine, MutationObserver)
├── index.html               # Popup UI Layout
├── style.css                # Styling (glassmorphism, glowing transitions, layout)
├── app.js                   # Popup Logic (state sync, stats animator, action triggers)
├── README.md                # Project documentation
├── LICENSE                  # MIT License
├── .gitignore               # Git exclude rules
└── assets/                  # Extension Icon Assets
      ├── icon-16.png        # Toolbar / small icon
      ├── icon-48.png        # Extensions management icon
      └── icon-128.png       # Chrome Web Store / details icon
```

---

## How to Install and Run Locally

Since this extension is in unpacked format, you can load it directly into Google Chrome via Developer Mode:

### Step 1: Open Chrome Extension Management
1. Launch Google Chrome.
2. In the URL address bar, navigate to: `chrome://extensions/` (or click the three-dot menu, select Extensions, and click Manage Extensions).

### Step 2: Enable Developer Mode
1. In the top-right corner of the Extensions page, toggle the **Developer mode** switch to **ON**.

### Step 3: Load the Unpacked Extension
1. In the top-left corner, click the **Load unpacked** button.
2. Browse to and select the project folder:
   `d:\HACKATHONS\hackweek\chrome_extension\extension`
3. Click **Select Folder**.

The extension is now loaded and visible in your extension list with no warnings or errors.

---

## How to Use

1. **Pin the Extension:** Click the extensions icon (puzzle piece) in the Chrome toolbar and click the pin icon next to **Random Cat Image Replacer**.
2. **Browse the Web:** Visit image-heavy websites (such as Wikipedia, GitHub, or news outlets). All images will automatically morph into cats.
3. **Open the Dashboard:** Click the extension's icon in your toolbar to see the glassmorphic card.
   * Toggle **Purr-ify Mode** off to restore original images instantly.
   * Watch the **Total Cats Spawned** counter rise.
   * Click **Purr-ify This Page** to force-run a replacement scan.

---

## Architectural Details and Design Decisions

### 1. Centralized Queue and Pre-fetching (`background.js`)
Instead of each image on a page triggering its own network request to The Cat API (which would slow down the page, load images out of order, and cause rate-limiting issues), the Background Service Worker maintains a central pool of 20 images.
* When the pool drops below 5, it pre-fetches a new batch in the background.
* It handles messages from multiple tabs asynchronously.

### 2. Intelligent Mutation Handling (`content.js`)
Many modern sites use frameworks that lazy-load images (setting `src` later) or replace elements dynamically.
* The content script observes not only `childList` (new image elements inserted) but also `attributes` (modifying `src` and `srcset` on existing images).
* To prevent infinite loops (where we replace an image's `src`, which triggers the observer, leading to another replacement), the script tracks its operations using custom data attributes: `data-cat-replaced` and `data-cat-url`.
* If a webpage script overwrites our cat image with a new source, `content.js` notices the difference and replaces it again.

### 3. Reversibility without Page Reload
To make the extension feel premium, we store the original `src` and responsive `srcset` inside custom data attributes (`data-original-src`, `data-original-srcset`) of each modified `img` tag.
* When the user toggles the extension off, we query all modified elements, restore their original attributes, and disconnect the MutationObserver.
* The page reverts to normal instantly, without interrupting the user's session or reloading.

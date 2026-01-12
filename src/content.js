const utilsUrl = chrome.runtime.getURL("src/utils.js");
const overlayUrl = chrome.runtime.getURL("src/overlay.js");

let utils;
let overlay;

const SELECTORS_DESCRIPTION = [
  "#description-inline-expander",
  "#description",
  "ytd-expander#description-inline-expander",
  "ytd-video-description-transcript-renderer"
];

const SELECTORS_EXPAND = [
  "#description-inline-expander tp-yt-paper-button#expand",
  "#description tp-yt-paper-button#expand",
  "ytd-text-inline-expander tp-yt-paper-button#expand",
  "ytd-text-inline-expander tp-yt-paper-button#expand-sizer",
  "ytd-text-inline-expander#description-inline-expander tp-yt-paper-button#expand",
  "ytd-text-inline-expander#description-inline-expander tp-yt-paper-button#expand-sizer",
  "button[aria-label='Show more']",
];

let currentRequestId = 0;

async function loadModules() {
  if (!utils) {
    utils = await import(utilsUrl);
  }
  if (!overlay) {
    overlay = await import(overlayUrl);
  }
}

function notifyBackground(videoId, { force = false } = {}) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(
      { type: "VIDEO_NAVIGATED", videoId, force },
      (response) => {
        if (chrome.runtime.lastError) {
          console.warn("Background unavailable", chrome.runtime.lastError);
          resolve(true); // proceed optimistically
          return;
        }
        resolve(response?.proceed);
      }
    );
  });
}

async function expandDescription() {
  const { waitForElement } = utils;
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    for (const sel of SELECTORS_EXPAND) {
      const btn = await waitForElement(sel, { timeout: 300, interval: 100 });
      if (btn) {
        const expanded = btn.getAttribute("aria-expanded");
        if (expanded === "true") return;
        btn.click();
        await new Promise((r) => setTimeout(r, 400));
        const expandedNow = btn.getAttribute("aria-expanded");
        if (expandedNow === "true") return;
      }
    }
    // Also try toggling the expander host if available
    const expander = document.querySelector("ytd-text-inline-expander#description-inline-expander");
    if (expander && expander.hasAttribute("is-expanded")) {
      return;
    }
  }
}

async function scrapeMetadata() {
  const { waitForElement, safeTextContent } = utils;
  await expandDescription();
  let descEl = null;
  for (const sel of SELECTORS_DESCRIPTION) {
    descEl = await waitForElement(sel, { timeout: 8000, interval: 200 });
    if (descEl) break;
  }
  const description = safeTextContent(descEl);
  const title = safeTextContent(document.querySelector("h1.ytd-watch-metadata"));
  const rawChannel = safeTextContent(document.querySelector("#channel-name"));
  const channel = (rawChannel || "").split(/\r?\n/)[0].trim();
  return { description, title, channel };
}

async function analyze(videoId) {
  const { getOverlay } = overlay;
  const ui = getOverlay();
  const requestId = ++currentRequestId;
  ui.showLoading();

  const meta = await scrapeMetadata();
  const payload = {
    video_id: videoId,
    description: meta.description,
    title: meta.title,
    channel: meta.channel
  };

  try {
    const res = await new Promise((resolve) => {
      chrome.runtime.sendMessage(
        { type: "ANALYZE_VIDEO", payload },
        (response) => resolve(response)
      );
    });
    if (requestId !== currentRequestId) {
      // A newer navigation/request started; ignore this stale response.
      return;
    }
    if (!res?.ok) {
      ui.showError("Backend unavailable. Please try again.");
      return;
    }
    const data = res.data || {};
    const sponsors = data?.sponsors || [];
    ui.showResults(sponsors);
  } catch (err) {
    console.error("Analyze failed", err);
    ui.showError("Could not analyze sponsors.");
  }
}

function resetOverlay() {
  const { resetIfExists } = overlay;
  resetIfExists();
}

async function handleNavigate(detail, { force = false } = {}) {
  const { getVideoIdFromUrl } = utils;
  const videoId =
    detail?.endpoint?.watchEndpoint?.videoId || getVideoIdFromUrl() || null;
  if (!videoId) {
    resetOverlay();
    return;
  }
  currentRequestId++;
  resetOverlay();
  const proceed = await notifyBackground(videoId, { force });
  if (proceed) {
    analyze(videoId);
  }
}

async function main() {
  await loadModules();
  window.addEventListener("yt-navigate-finish", (evt) =>
    handleNavigate(evt?.detail)
  );
  window.addEventListener("yt-navigate-start", () => resetOverlay());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) resetOverlay();
  });
  // initial load
  handleNavigate({}, { force: true });
}

main().catch((err) => console.error("Ad-Alert content init failed", err));


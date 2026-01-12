/* Background service worker (MV3) */

const lastVideoByTab = new Map();
const BACKEND_URL = "https://adalert-backend-65054298748.northamerica-northeast2.run.app/analyze";

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "VIDEO_NAVIGATED") {
    const tabId = sender.tab?.id;
    const videoId = message.videoId;
    const force = Boolean(message.force);
    if (!tabId || !videoId) {
      sendResponse({ proceed: false, reason: "missing-tab-or-video" });
      return;
    }
    const prev = lastVideoByTab.get(tabId);
    if (force || prev !== videoId) {
      lastVideoByTab.set(tabId, videoId);
      sendResponse({ proceed: true, videoId });
    } else {
      sendResponse({ proceed: false, reason: "same-video" });
    }
    return true;
  }

  if (message?.type === "ANALYZE_VIDEO") {
    (async () => {
      try {
        const res = await fetch(BACKEND_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(message.payload || {}),
        });
        if (!res.ok) {
          sendResponse({
            ok: false,
            error: `Backend responded ${res.status}`,
          });
          return;
        }
        const data = await res.json();
        sendResponse({ ok: true, data });
      } catch (err) {
        console.warn("Backend fetch failed", err);
        sendResponse({ ok: false, error: err?.message || "fetch-failed" });
      }
    })();
    return true; // async
  }

  return false;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  lastVideoByTab.delete(tabId);
});


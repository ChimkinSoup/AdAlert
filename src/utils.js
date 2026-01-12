export function getVideoIdFromUrl(url = window.location.href) {
  try {
    const parsed = new URL(url);
    const v = parsed.searchParams.get("v");
    return v || null;
  } catch (err) {
    console.warn("Failed to parse video id", err);
    return null;
  }
}

export async function waitForElement(selector, { timeout = 10000, interval = 200 } = {}) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const el = document.querySelector(selector);
    if (el) return el;
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
  return null;
}

export function safeTextContent(el) {
  return (el?.textContent || "").trim();
}

export function uniqueBy(arr, keyFn) {
  const seen = new Set();
  return arr.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}


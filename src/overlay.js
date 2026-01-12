const STYLE_URL = chrome.runtime.getURL("src/styles.css");

class OverlayController {
  constructor() {
    this.root = null;
    this.shadow = null;
    this.card = null;
    this.listEl = null;
    this.statusEl = null;
    this.titleEl = null;
    this.hideTimer = null;
  }

  ensure() {
    if (this.root && document.contains(this.root)) return;

    const host = document.getElementById("movie_player") || document.body;
    this.root = document.createElement("div");
    this.root.id = "ad-alert-overlay-root";
    this.shadow = this.root.attachShadow({ mode: "open" });

    const styleLink = document.createElement("link");
    styleLink.rel = "stylesheet";
    styleLink.href = STYLE_URL;
    this.shadow.appendChild(styleLink);

    const parent = document.createElement("div");
    parent.className = "ad-alert-parent";
    parent.addEventListener("mouseenter", () => this.showCard());
    parent.addEventListener("mouseleave", () => this.hideCard());

    const card = document.createElement("div");
    card.className = "ad-alert-card";
    this.card = card;

    const title = document.createElement("div");
    title.className = "ad-alert-title";
    title.textContent = "Contains the following sponsors:";
    this.titleEl = title;

    const list = document.createElement("ul");
    list.className = "ad-alert-list";
    this.listEl = list;

    const status = document.createElement("div");
    status.className = "ad-alert-status";
    this.statusEl = status;

    card.appendChild(title);
    card.appendChild(list);
    card.appendChild(status);
    parent.appendChild(card);
    this.shadow.appendChild(parent);
    host.prepend(this.root);
  }

  setList(items, placeholder = null) {
    this.listEl.innerHTML = "";
    if (!items || items.length === 0) {
      if (placeholder) {
        const li = document.createElement("li");
        li.textContent = placeholder;
        this.listEl.appendChild(li);
      }
      return;
    }
    items.forEach((text) => {
      const li = document.createElement("li");
      li.textContent = text;
      this.listEl.appendChild(li);
    });
  }

  setStatus(text) {
    this.statusEl.textContent = text || "";
    this.statusEl.style.display = text ? "block" : "none";
  }

  showCard() {
    if (!this.card) return;
    this.card.classList.remove("ad-alert-faded");
  }

  hideCard() {
    if (!this.card) return;
    this.card.classList.add("ad-alert-faded");
  }

  showForFiveSeconds() {
    this.showCard();
    if (this.hideTimer) clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => this.hideCard(), 5000);
  }

  showLoading() {
    this.setList([], "Searching...");
    this.setStatus("");
    this.showForFiveSeconds();
  }

  showError(message) {
    this.setList([]);
    this.setStatus(message || "Unable to analyze sponsors.");
    this.showForFiveSeconds();
  }

  showResults(results) {
    const names = (results || []).map((r) => {
      if (!r) return "";
      const name = r.name || r;
      return name;
    }).filter(Boolean);
    this.setList(names, "No sponsors detected.");
    this.setStatus("");
    this.showForFiveSeconds();
  }

  reset() {
    this.setList([]);
    this.setStatus("");
    this.hideCard();
  }
}

let singleton;

export function getOverlay() {
  if (!singleton) singleton = new OverlayController();
  singleton.ensure();
  return singleton;
}

export function resetIfExists() {
  if (singleton) {
    singleton.reset();
  }
}

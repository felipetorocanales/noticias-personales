// Pulso Humor — Agregador estilo Jaidefinichon sin ruido ni repeticiones (Deck Horizontal por defecto)

const CANONICAL_HUMOR_URL = "https://pulso-independiente.web.app/humor";
const STORAGE_KEYS = {
  theme: "pulso_theme",
  seen: "pulso_humor_seen_v1",
  saved: "pulso_humor_saved_v1",
  customBlocked: "pulso_humor_custom_blocked",
  disabledSources: "pulso_humor_disabled_sources",
  viewMode: "pulso_humor_view_mode"
};
const MAX_SEEN_HISTORY = 3000;
const BATCH_SIZE = 20;

const BASE_NOISE_GROUPS = [
  {
    name: "Gurús / Sermones",
    patterns: [
      /\bgur[uú]s?\b/i, /\bautoayuda\b/i, /estoicism/i, /\bstoic(?:ism)?\b/i,
      /\bmindset\b/i, /\bcoach de vida\b/i, /\blife coach\b/i, /\bdesarrollo personal\b/i,
      /mentalidad de tibur[oó]n/i, /motivaci[oó]n diaria/i, /frases de vida/i,
      /\bgrindset\b/i, /\balpha male\b/i, /self[- ]?improvement/i, /hustle culture/i
    ]
  },
  {
    name: "Sad / Depresión / Soledad",
    patterns: [
      /\bsad\b/i, /\bsadposting\b/i, /depresi[oó]n/i, /\bdepression\b/i,
      /deprimid/i, /\bsoledad\b/i, /\bloneliness\b/i, /\blonely\b/i,
      /suicid/i, /\bansiedad\b/i, /\banxiety\b/i, /coraz[oó]n roto/i,
      /\bheartbreak\b/i, /\bdesamor\b/i, /nadie me quiere/i
    ]
  },
  {
    name: "NSFW / Hipersexualizado",
    patterns: [
      /\bonlyfans\b/i, /\bfansly\b/i, /\bnsfw\b/i, /\bporno?\b/i,
      /\bhentai\b/i, /\brule ?34\b/i, /er[oó]tic/i, /desnud/i,
      /\bnudes?\b/i, /\bmilf\b/i, /\bahegao\b/i, /thirst trap/i, /\bhorny\b/i
    ]
  },
  {
    name: "Basura IA (AI Slop)",
    patterns: [
      /\bai slop\b/i, /\bai[- ]generated\b/i, /\bmidjourney\b/i,
      /\bstable diffusion\b/i, /\bdall-?e\b/i, /\bhecho con ia\b/i,
      /\bgenerado por ia\b/i, /\bai art\b/i
    ]
  },
  {
    name: "Política / Spam",
    patterns: [
      /\bsponsored\b/i, /\bpromoted\b/i, /\blink in bio\b/i,
      /\btrump\b/i, /\bbiden\b/i, /\bpol[ií]tica\b/i,
      /\bdiputad[oa]s?\b/i, /\bsenador(?:es|a|as)?\b/i, /\belecciones\b/i,
      /\bfar[aá]ndula\b/i, /\bgran hermano\b/i
    ]
  }
];

const MAIN_FILTERS = [
  { id: "unseen", label: "Sin ver", icon: "✨" },
  { id: "chile_latam", label: "Chile & LatAm", icon: "🇨🇱" },
  { id: "clips_gifs", label: "Clips & GIFs", icon: "🎬" },
  { id: "all", label: "Todo", icon: "🌎" },
  { id: "saved", label: "Guardados", icon: "🔖" },
  { id: "seen", label: "Vistos", icon: "👁️" }
];

const CATEGORY_FILTERS = [
  { id: "all", label: "Todas", icon: "🎯" },
  { id: "chilensis", label: "Chilensis", icon: "🇨🇱" },
  { id: "dank", label: "Dank & Absurdo", icon: "💀" },
  { id: "curseadas", label: "Curseadas WTF", icon: "👁️" },
  { id: "animalitos", label: "Animalitos", icon: "🐱" },
  { id: "simpsons", label: "Los Simpsons", icon: "🍩" },
  { id: "gamer", label: "Pro Gamer", icon: "🎮" },
  { id: "redes", label: "Redes & Carteles", icon: "💬" },
  { id: "vinetas", label: "Viñetas", icon: "✏️" }
];

const CATEGORY_META = Object.fromEntries(
  CATEGORY_FILTERS.slice(1).map((c) => [c.id, `${c.icon} ${c.label}`])
);
CATEGORY_META.clips = "🎬 Clips";

const SOURCE_BADGES = {
  jaidefinichon: "🔥",
  yo_ctm: "🇨🇱",
  dylantero: "🕶️",
  dankgentina: "🧉",
  "2latinoforyou": "🌎",
  cuantocabron: "😈",
  cuantarazon: "🧠",
  vistoenlasredes: "💬",
  memesenespanol: "🎭",
  spanishmeme: "🇪🇸",
  beelcitosmemes: "⚡",
  maau: "🌮",
  latinopeopletwitter: "🦜",
  "9gag-video": "🎬",
  "9gag-funny": "😂",
  "9gag-meme": "🗿",
  dankmemes: "💀",
  shitposting: "📡",
  blursedimages: "👁️",
  cursedimages: "🕸️",
  simpsonsshitposting: "🍩",
  thesimpsons: "📺",
  meow_irl: "🐱",
  oneorangebraincell: "🍊",
  catmemes: "😹",
  dogmemes: "🐶",
  gaming: "🎮",
  pcmasterrace: "🖥️",
  comics: "✏️",
  "lemmy-memes": "🍋",
  "lemmy-animals": "🐾"
};

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

function writeJsonStorage(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (_) {}
}

function loadSeenOrderedIds() {
  const arr = readJsonStorage(STORAGE_KEYS.seen, []);
  if (!Array.isArray(arr)) return [];
  return arr.filter((x) => typeof x === "string").slice(-MAX_SEEN_HISTORY);
}

const initialSeenList = loadSeenOrderedIds();

const state = {
  items: [],
  sources: [],
  sourceStats: [],
  blockedExamples: [],
  totalBlockedNoise: 0,
  generatedAt: null,
  mainFilter: "unseen",
  categoryFilter: "all",
  searchQuery: "",
  viewMode: localStorage.getItem(STORAGE_KEYS.viewMode) === "vertical" ? "vertical" : "horizontal",
  activeSlideIndex: 0,
  seenOrdered: initialSeenList,
  seenIds: new Set(initialSeenList),
  sessionSeenIds: new Set(),
  savedIds: new Set(readJsonStorage(STORAGE_KEYS.saved, [])),
  customBlockedWords: readJsonStorage(STORAGE_KEYS.customBlocked, []),
  disabledSources: new Set(readJsonStorage(STORAGE_KEYS.disabledSources, [])),
  brokenIds: new Set(),
  shuffledOrderIds: null,
  renderedCount: 0,
  currentVisibleList: [],
  lightboxIndex: -1,
  userMuted: true,
  pendingFreshPayload: null,
  targetMemeId: new URLSearchParams(window.location.search).get("m"),
  deepLinkItem: null,
  archiveItems: null
};

let seenObserver = null;
let videoObserver = null;
let sentinelObserver = null;
const seenHoverTimers = new Map();
let lastWheelStepTs = 0;

function isHorizontal() {
  return state.viewMode === "horizontal";
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showToast(msg) {
  const el = document.getElementById("toastMessage");
  if (!el) return;
  el.textContent = msg;
  el.classList.remove("hidden");
  el.classList.add("show");
  clearTimeout(window.__humorToastTimer);
  window.__humorToastTimer = setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => el.classList.add("hidden"), 200);
  }, 2200);
}

function formatRelativeTime(isoStr) {
  if (!isoStr) return "Reciente";
  const ts = Date.parse(isoStr);
  if (Number.isNaN(ts)) return "Reciente";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Hace instantes";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `Hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Hace ${hrs} h`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "Ayer";
  if (days < 7) return `Hace ${days} d`;
  return new Date(ts).toLocaleDateString("es-CL", { day: "numeric", month: "short" });
}

function setupTheme() {
  const urlTheme = new URLSearchParams(window.location.search).get("theme");
  const saved = urlTheme || localStorage.getItem(STORAGE_KEYS.theme) || "dark";
  document.documentElement.setAttribute("data-theme", saved);
  updateThemeButton();
}

function updateThemeButton() {
  const btn = document.getElementById("themeToggleBtn");
  if (!btn) return;
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  btn.textContent = current === "dark" ? "☀️" : "🌙";
  btn.title = current === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro";
}

function checkNoiseClient(item) {
  const blob = `${item.title || ""} ${(item.tags || []).join(" ")} ${item.sourceName || ""}`.trim();
  if (!blob) return { blocked: false };

  for (const group of BASE_NOISE_GROUPS) {
    for (const pat of group.patterns) {
      const m = blob.match(pat);
      if (m) {
        return { blocked: true, reason: `${group.name}: ${m[0]}` };
      }
    }
  }

  const lowerBlob = blob.toLowerCase();
  for (const word of state.customBlockedWords) {
    const clean = (word || "").trim().toLowerCase();
    if (clean && lowerBlob.includes(clean)) {
      return { blocked: true, reason: `Filtro personal: ${word}` };
    }
  }
  return { blocked: false };
}

function persistSeenIds() {
  if (state.seenOrdered.length > MAX_SEEN_HISTORY) {
    state.seenOrdered = state.seenOrdered.slice(-MAX_SEEN_HISTORY);
    state.seenIds = new Set(state.seenOrdered);
  }
  writeJsonStorage(STORAGE_KEYS.seen, state.seenOrdered);
}

function markAsSeen(id, options = {}) {
  if (!id) return;
  const { recordSession = true, isNew = !state.seenIds.has(id) } = options;
  if (isNew) {
    state.seenIds.add(id);
    state.seenOrdered.push(id);
    persistSeenIds();
  }
  if (recordSession) {
    state.sessionSeenIds.add(id);
  }
  updateFlushSeenPill();
}

function unmarkSeen(id) {
  if (!state.seenIds.has(id)) return;
  state.seenIds.delete(id);
  state.sessionSeenIds.delete(id);
  state.seenOrdered = state.seenOrdered.filter((x) => x !== id);
  persistSeenIds();
  updateFlushSeenPill();
}

function updateFlushSeenPill() {
  const btn = document.getElementById("flushSessionSeenBtn");
  const label = document.getElementById("flushSessionSeenLabel");
  if (!btn || !label) return;
  const count = state.sessionSeenIds.size;
  if (state.mainFilter === "unseen" && count > 0) {
    btn.classList.remove("hidden");
    label.textContent = String(count);
  } else {
    btn.classList.add("hidden");
  }
}

function getEligibleItems(ignoreMainFilter = false) {
  let list = state.items.filter((item) => {
    if (state.brokenIds.has(item.id)) return false;
    if (state.disabledSources.has(item.sourceId)) return false;
    if (checkNoiseClient(item).blocked) return false;

    if (state.searchQuery) {
      const q = state.searchQuery.toLowerCase();
      const hay = `${item.title || ""} ${item.sourceName || ""} ${item.category || ""} ${(item.tags || []).join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (state.shuffledOrderIds) {
    const orderMap = new Map(state.shuffledOrderIds.map((id, idx) => [id, idx]));
    list = [...list].sort((a, b) => (orderMap.get(a.id) ?? 99999) - (orderMap.get(b.id) ?? 99999));
  }

  if (ignoreMainFilter) return list;

  let filtered = list.filter((item) => {
    if (!matchesMainFilter(item, state.mainFilter)) return false;
    if (state.categoryFilter !== "all" && item.category !== state.categoryFilter) return false;
    return true;
  });

  if (state.deepLinkItem) {
    filtered = [
      state.deepLinkItem,
      ...filtered.filter((it) => it.id !== state.deepLinkItem.id)
    ];
  }

  return filtered;
}

function matchesMainFilter(item, filterId) {
  switch (filterId) {
    case "unseen":
      return !state.seenIds.has(item.id) || state.sessionSeenIds.has(item.id);
    case "chile_latam":
      return item.region === "chile" || item.region === "latam" || item.region === "es";
    case "clips_gifs":
      return item.mediaType === "video" || item.mediaType === "gif" || item.category === "clips";
    case "saved":
      return state.savedIds.has(item.id);
    case "seen":
      return state.seenIds.has(item.id);
    case "all":
    default:
      return true;
  }
}

function renderFilterBars() {
  const mainBar = document.getElementById("humorMainFiltersBar");
  const catBar = document.getElementById("humorCategoryFiltersBar");
  const baseEligible = getEligibleItems(true);

  if (mainBar) {
    mainBar.innerHTML = MAIN_FILTERS.map((f) => {
      const isActive = state.mainFilter === f.id;
      const count = baseEligible.filter((item) => matchesMainFilter(item, f.id)).length;
      return `
        <button
          type="button"
          class="filter-main-btn ${isActive ? "active" : ""}"
          data-main-filter="${escapeHtml(f.id)}"
          role="tab"
          aria-selected="${isActive ? "true" : "false"}"
        >
          <span>${f.icon}</span>
          <span>${escapeHtml(f.label)}</span>
          <span class="filter-count">${count}</span>
        </button>
      `;
    }).join("");
  }

  if (catBar) {
    const contextItems = baseEligible.filter((item) => matchesMainFilter(item, state.mainFilter));
    catBar.innerHTML = CATEGORY_FILTERS.map((c) => {
      const isActive = state.categoryFilter === c.id;
      const count = c.id === "all"
        ? contextItems.length
        : contextItems.filter((item) => item.category === c.id).length;
      return `
        <button
          type="button"
          class="filter-topic-btn ${isActive ? "active" : ""}"
          data-category-filter="${escapeHtml(c.id)}"
          role="tab"
          aria-selected="${isActive ? "true" : "false"}"
        >
          <span>${c.icon}</span>
          <span>${escapeHtml(c.label)}</span>
          <span class="filter-count">${count}</span>
        </button>
      `;
    }).join("");
  }

  updateFiltersActiveIndicator();
}

function updateFiltersActiveIndicator() {
  const dot = document.getElementById("filtersActiveDot");
  if (!dot) return;
  const hasActiveFilter = state.mainFilter !== "unseen" || state.categoryFilter !== "all";
  dot.classList.toggle("hidden", !hasActiveFilter);
}

function updateDeckControls() {
  const total = state.currentVisibleList.length;
  if (total === 0) {
    state.activeSlideIndex = 0;
  } else {
    state.activeSlideIndex = Math.max(0, Math.min(total - 1, state.activeSlideIndex));
  }

  const counterEl = document.getElementById("deckCounterPill");
  const progressEl = document.getElementById("deckProgressFill");
  const prevBtn = document.getElementById("deckPrevBtn");
  const nextBtn = document.getElementById("deckNextBtn");

  if (counterEl) {
    counterEl.textContent = total > 0 ? `${state.activeSlideIndex + 1} / ${total}` : "0 / 0";
  }
  if (progressEl) {
    const pct = total > 0 ? ((state.activeSlideIndex + 1) / total) * 100 : 0;
    progressEl.style.width = `${pct.toFixed(2)}%`;
  }
  if (prevBtn) {
    prevBtn.disabled = !isHorizontal() || total === 0 || state.activeSlideIndex <= 0;
  }
  if (nextBtn) {
    nextBtn.disabled = !isHorizontal() || total === 0 || state.activeSlideIndex >= total - 1;
  }
}

function setActiveSlideCard(index) {
  const total = state.currentVisibleList.length;
  if (!total) {
    state.activeSlideIndex = 0;
    updateDeckControls();
    return;
  }
  const safeIdx = Math.max(0, Math.min(total - 1, index));
  state.activeSlideIndex = safeIdx;

  const cards = document.querySelectorAll("#humorStreamContainer .meme-card");
  cards.forEach((card) => {
    const cardIdx = parseInt(card.getAttribute("data-slide-idx"), 10);
    card.classList.toggle("is-active-slide", cardIdx === safeIdx);
  });

  updateDeckControls();
}

function updateStatusBar() {
  const summaryEl = document.getElementById("statusSummaryText");
  const updatedEl = document.getElementById("statusUpdatedText");
  const toggleBtn = document.getElementById("viewModeToggleBtn");
  const toggleIcon = document.getElementById("viewModeToggleIcon");
  const toggleLabel = document.getElementById("viewModeToggleLabel");

  document.body.classList.toggle("mode-horizontal", isHorizontal());

  const totalVisible = state.currentVisibleList.length;
  const unseenTotal = state.items.filter(
    (it) => !state.brokenIds.has(it.id) && !state.disabledSources.has(it.sourceId) && !state.seenIds.has(it.id)
  ).length;

  if (summaryEl) {
    if (state.mainFilter === "unseen") {
      summaryEl.textContent = `${unseenTotal} sin ver`;
    } else {
      summaryEl.textContent = `${totalVisible} memes`;
    }
  }

  if (updatedEl) {
    updatedEl.textContent = state.generatedAt
      ? `Actualizado ${formatRelativeTime(state.generatedAt)}`
      : "Cargando...";
  }

  if (toggleBtn && toggleIcon && toggleLabel) {
    if (isHorizontal()) {
      toggleIcon.textContent = "↕";
      toggleLabel.textContent = "Vertical";
      toggleBtn.classList.remove("active-accent");
    } else {
      toggleIcon.textContent = "↔";
      toggleLabel.textContent = "Horizontal";
      toggleBtn.classList.add("active-accent");
    }
  }

  const shieldBadge = document.getElementById("shieldBlockedBadge");
  if (shieldBadge) {
    const blocked = getEffectiveBlockedCount();
    shieldBadge.textContent = blocked;
    shieldBadge.classList.toggle("hidden", blocked === 0);
  }
  updateFlushSeenPill();
  updateFiltersActiveIndicator();
  updateDeckControls();
}

function getEffectiveBlockedCount() {
  let clientExtra = 0;
  for (const it of state.items) {
    if (checkNoiseClient(it).blocked) clientExtra++;
  }
  return (state.totalBlockedNoise || 0) + clientExtra;
}

function buildCardHtml(item, index) {
  const badgeIcon = SOURCE_BADGES[item.sourceId] || "😂";
  const catLabel = CATEGORY_META[item.category] || "😂 Humor";
  const isSaved = state.savedIds.has(item.id);
  const isSeen = state.seenIds.has(item.id);
  const eager = index < 3 ? "eager" : "lazy";
  const timeText = formatRelativeTime(item.publishedAt || item.firstSeenAt);
  const isTarget = state.deepLinkItem && state.deepLinkItem.id === item.id;
  const isActive = isHorizontal() && index === state.activeSlideIndex;

  let mediaHtml = "";
  if (item.mediaType === "video" && item.videoUrl) {
    const mutedAttr = state.userMuted ? "muted" : "";
    const soundLabel = state.userMuted ? "🔇 Sin audio" : "🔊 Con audio";
    mediaHtml = `
      <div class="meme-media-frame">
        <span class="media-type-chip">CLIP</span>
        <video
          src="${escapeHtml(item.videoUrl)}"
          ${item.mediaUrl ? `poster="${escapeHtml(item.mediaUrl)}"` : ""}
          playsinline
          loop
          preload="metadata"
          ${mutedAttr}
          data-meme-video="1"
          data-meme-id="${escapeHtml(item.id)}"
        ></video>
        ${item.hasAudio ? `<button type="button" class="video-sound-btn" data-toggle-sound="${escapeHtml(item.id)}">${soundLabel}</button>` : ""}
      </div>
    `;
  } else {
    mediaHtml = `
      <div class="meme-media-frame">
        ${item.mediaType === "gif" ? '<span class="media-type-chip">GIF</span>' : ""}
        <img
          src="${escapeHtml(item.mediaUrl)}"
          alt="${escapeHtml(item.title || `Meme de ${item.sourceName}`)}"
          loading="${eager}"
          decoding="async"
          referrerpolicy="no-referrer"
          data-open-lightbox="${escapeHtml(item.id)}"
          data-meme-img="${escapeHtml(item.id)}"
        />
      </div>
    `;
  }

  return `
    <article
      class="meme-card ${isActive ? "is-active-slide" : ""} ${isTarget ? "highlight-target-card" : ""}"
      id="meme-${escapeHtml(item.id)}"
      data-meme-id="${escapeHtml(item.id)}"
      data-slide-idx="${index}"
    >
      <header class="meme-card-header">
        <div class="meme-source-meta">
          <span class="meme-source-badge" aria-hidden="true">${badgeIcon}</span>
          <div class="meme-source-text">
            <span class="meme-source-name">${escapeHtml(item.sourceName)}</span>
            <span class="meme-time-sub">${escapeHtml(timeText)}</span>
          </div>
        </div>
        <div class="meme-header-tags">
          ${isSeen && state.mainFilter !== "seen" ? '<span class="meme-seen-pill">Visto</span>' : ""}
          <button type="button" class="meme-cat-pill" data-filter-cat="${escapeHtml(item.category)}" title="Filtrar por esta categoría">
            ${escapeHtml(catLabel)}
          </button>
        </div>
      </header>
      ${item.title ? `<p class="meme-card-title">${escapeHtml(item.title)}</p>` : ""}
      ${mediaHtml}
      <footer class="meme-card-footer">
        <div class="meme-actions-left">
          <button type="button" class="btn-card-action ${isSaved ? "saved" : ""}" data-toggle-save="${escapeHtml(item.id)}">
            ${isSaved ? "🔖 Guardado" : "🔖 Guardar"}
          </button>
          <button type="button" class="btn-card-action ${isSeen ? "seen-done" : ""}" data-mark-seen="${escapeHtml(item.id)}">
            ${isSeen ? "✓ Visto" : "👁️ Visto"}
          </button>
          <button type="button" class="btn-card-action" data-share-meme="${escapeHtml(item.id)}">
            📤 Compartir
          </button>
        </div>
        <a class="btn-external-link" href="${escapeHtml(item.postUrl || item.sourceSite)}" target="_blank" rel="noopener noreferrer" title="Abrir publicación original">
          Original ↗
        </a>
      </footer>
    </article>
  `;
}

function disconnectObservers() {
  if (seenObserver) {
    seenObserver.disconnect();
    seenObserver = null;
  }
  if (videoObserver) {
    videoObserver.disconnect();
    videoObserver = null;
  }
  seenHoverTimers.forEach((t) => clearTimeout(t));
  seenHoverTimers.clear();
}

function attachCardObservers(cards) {
  if (!cards || !cards.length) return;
  const container = document.getElementById("humorStreamContainer");
  const obsRoot = isHorizontal() ? container : null;

  if (!seenObserver) {
    seenObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const card = entry.target;
          const id = card.getAttribute("data-meme-id");
          if (!id) continue;

          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            if (isHorizontal()) {
              const idx = parseInt(card.getAttribute("data-slide-idx"), 10);
              if (!Number.isNaN(idx)) {
                setActiveSlideCard(idx);
              }
            }
            if (!seenHoverTimers.has(id) && !state.seenIds.has(id)) {
              const timer = setTimeout(() => {
                markAsSeen(id, { recordSession: true });
                seenHoverTimers.delete(id);
              }, 600);
              seenHoverTimers.set(id, timer);
            }
          } else {
            const pending = seenHoverTimers.get(id);
            if (pending) {
              clearTimeout(pending);
              seenHoverTimers.delete(id);
            }
            if (!state.seenIds.has(id)) {
              if (isHorizontal()) {
                const leftEdge = entry.rootBounds ? entry.rootBounds.left : 0;
                if (entry.boundingClientRect.right < leftEdge + 40) {
                  markAsSeen(id, { recordSession: true });
                }
              } else if (entry.boundingClientRect.bottom < 80) {
                markAsSeen(id, { recordSession: true });
              }
            }
          }
        }
      },
      { root: obsRoot, threshold: [0, 0.55, 0.7] }
    );
  }

  if (!videoObserver) {
    videoObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            if (video.dataset.userPaused === "1") continue;
            document.querySelectorAll("video[data-meme-video]").forEach((other) => {
              if (other !== video && !other.paused) other.pause();
            });
            video.muted = state.userMuted;
            video.play().catch(() => {});
          } else if (!video.paused) {
            video.pause();
          }
        }
      },
      { root: obsRoot, threshold: [0.25, 0.65] }
    );
  }

  for (const card of cards) {
    seenObserver.observe(card);

    const img = card.querySelector("img[data-meme-img]");
    if (img) {
      img.addEventListener("error", () => handleBrokenMedia(card.getAttribute("data-meme-id"), card), { once: true });
    }
    const video = card.querySelector("video[data-meme-video]");
    if (video) {
      videoObserver.observe(video);
      video.addEventListener("error", () => handleBrokenMedia(card.getAttribute("data-meme-id"), card), { once: true });
      video.addEventListener("click", () => {
        if (video.paused) {
          delete video.dataset.userPaused;
          video.play().catch(() => {});
        } else {
          video.dataset.userPaused = "1";
          video.pause();
        }
      });
    }
  }
}

function reindexRenderedCards() {
  const cards = document.querySelectorAll("#humorStreamContainer .meme-card");
  cards.forEach((card, idx) => {
    card.setAttribute("data-slide-idx", String(idx));
  });
}

function handleBrokenMedia(id, cardEl) {
  if (!id) return;
  state.brokenIds.add(id);
  state.currentVisibleList = state.currentVisibleList.filter((x) => x.id !== id);
  if (cardEl && cardEl.parentNode) {
    cardEl.remove();
    reindexRenderedCards();
    setActiveSlideCard(Math.min(state.activeSlideIndex, Math.max(0, state.currentVisibleList.length - 1)));
  }
}

function ensureSentinelInStream(container) {
  let sentinel = document.getElementById("humorScrollSentinel");
  if (!sentinel) {
    sentinel = document.createElement("div");
    sentinel.id = "humorScrollSentinel";
    sentinel.className = "scroll-sentinel";
    sentinel.setAttribute("aria-hidden", "true");
  }
  if (sentinel.parentNode !== container) {
    container.appendChild(sentinel);
  }
  return sentinel;
}

function appendNextBatch() {
  const container = document.getElementById("humorStreamContainer");
  if (!container) return;

  const list = state.currentVisibleList;
  if (state.renderedCount >= list.length) return;

  const sentinel = ensureSentinelInStream(container);
  const nextSlice = list.slice(state.renderedCount, state.renderedCount + BATCH_SIZE);
  const temp = document.createElement("div");
  temp.innerHTML = nextSlice.map((item, idx) => buildCardHtml(item, state.renderedCount + idx)).join("");

  const newCards = Array.from(temp.children);
  const frag = document.createDocumentFragment();
  for (const c of newCards) frag.appendChild(c);
  container.insertBefore(frag, sentinel);

  state.renderedCount += nextSlice.length;
  attachCardObservers(newCards);
}

function renderStream() {
  const container = document.getElementById("humorStreamContainer");
  if (!container) return;

  disconnectObservers();
  document.body.classList.toggle("mode-horizontal", isHorizontal());
  container.classList.toggle("mode-horizontal", isHorizontal());
  container.classList.toggle("mode-vertical", !isHorizontal());

  const list = getEligibleItems(false);
  state.currentVisibleList = list;
  state.renderedCount = 0;
  state.activeSlideIndex = 0;

  renderFilterBars();
  updateStatusBar();

  if (!list.length) {
    const emptyMsg =
      state.mainFilter === "unseen" && state.items.length > 0
        ? "¡Ya viste todos los memes nuevos por ahora! Vuelve en 30 min o revisa el resto."
        : "No hay publicaciones con este filtro.";
    container.innerHTML = `
      <div class="empty-state">
        <p>${escapeHtml(emptyMsg)}</p>
        <div class="empty-state-actions">
          ${state.mainFilter === "unseen" ? '<button type="button" class="btn-primary" data-main-filter="all">🌎 Ver todos los memes</button>' : ""}
          ${state.categoryFilter !== "all" ? '<button type="button" class="btn-card-action" data-category-filter="all">🎯 Todas las categorías</button>' : ""}
          ${state.searchQuery ? '<button type="button" class="btn-card-action" id="emptyResetSearchBtn">Limpiar búsqueda</button>' : ""}
        </div>
      </div>
      <div id="humorScrollSentinel" class="scroll-sentinel" aria-hidden="true"></div>
    `;
    updateDeckControls();
    return;
  }

  container.innerHTML = '<div id="humorScrollSentinel" class="scroll-sentinel" aria-hidden="true"></div>';
  container.scrollLeft = 0;
  if (!isHorizontal()) {
    window.scrollTo({ top: 0 });
  }

  appendNextBatch();
  setupScrollSentinel();
  if (isHorizontal()) {
    setActiveSlideCard(0);
  }
}

function setupScrollSentinel() {
  const container = document.getElementById("humorStreamContainer");
  const sentinel = document.getElementById("humorScrollSentinel");
  if (!sentinel) return;
  if (sentinelObserver) sentinelObserver.disconnect();
  sentinelObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        appendNextBatch();
      }
    },
    {
      root: isHorizontal() ? container : null,
      rootMargin: isHorizontal() ? "0px 900px 0px 0px" : "0px 0px 600px 0px"
    }
  );
  sentinelObserver.observe(sentinel);
}

function scrollToSlide(targetIdx) {
  const total = state.currentVisibleList.length;
  if (!total || !isHorizontal()) return;
  const clamped = Math.max(0, Math.min(total - 1, targetIdx));

  while (clamped >= state.renderedCount - 4 && state.renderedCount < total) {
    appendNextBatch();
  }

  const card = document.querySelector(`#humorStreamContainer .meme-card[data-slide-idx="${clamped}"]`);
  setActiveSlideCard(clamped);
  if (card) {
    card.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }
}

function stepSlide(delta) {
  scrollToSlide(state.activeSlideIndex + delta);
}

function syncActiveSlideFromTrackCenter() {
  if (!isHorizontal()) return;
  const container = document.getElementById("humorStreamContainer");
  if (!container) return;
  const cards = container.querySelectorAll(".meme-card");
  if (!cards.length) return;

  const rect = container.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  let bestIdx = state.activeSlideIndex;
  let bestDist = Infinity;

  cards.forEach((card) => {
    const cRect = card.getBoundingClientRect();
    const dist = Math.abs(cRect.left + cRect.width / 2 - centerX);
    if (dist < bestDist) {
      bestDist = dist;
      const idx = parseInt(card.getAttribute("data-slide-idx"), 10);
      if (!Number.isNaN(idx)) bestIdx = idx;
    }
  });

  if (bestIdx !== state.activeSlideIndex) {
    setActiveSlideCard(bestIdx);
  }
}

async function fetchFeedJson(bustCache = false) {
  const bucket = bustCache ? Date.now() : Math.floor(Date.now() / (5 * 60 * 1000));
  const res = await fetch(`/data/humor-feed.json?v=${bucket}`, {
    cache: bustCache ? "no-store" : "default"
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function applyFeedPayload(data) {
  state.items = data.items || [];
  state.sources = data.sources || [];
  state.sourceStats = data.sourceStats || [];
  state.blockedExamples = data.blockedExamples || [];
  state.totalBlockedNoise = data.totalBlockedNoise || 0;
  state.generatedAt = data.generatedAt || null;
}

async function loadHumorFeed(bustCache = false) {
  try {
    const data = await fetchFeedJson(bustCache);
    applyFeedPayload(data);
    if (state.targetMemeId) {
      await handleTargetMemeDeepLink(state.targetMemeId);
    } else {
      renderStream();
    }
  } catch (err) {
    console.error("[Pulso Humor] Error cargando humor-feed.json:", err);
    const container = document.getElementById("humorStreamContainer");
    if (container) {
      container.innerHTML = `
        <div class="empty-state">
          <p>No se pudo cargar el feed de humor en este momento.</p>
          <button type="button" class="btn-primary" id="retryLoadHumorBtn">🔄 Reintentar</button>
        </div>
        <div id="humorScrollSentinel" class="scroll-sentinel" aria-hidden="true"></div>
      `;
    }
  }
}

async function checkFreshHumorBackground() {
  try {
    const fresh = await fetchFeedJson(true);
    if (!fresh || !fresh.items) return;
    if (state.generatedAt && fresh.generatedAt === state.generatedAt) return;

    const currentIds = new Set(state.items.map((x) => x.id));
    const newOnes = fresh.items.filter((x) => !currentIds.has(x.id) && !state.seenIds.has(x.id));
    if (newOnes.length > 0) {
      state.pendingFreshPayload = fresh;
      const banner = document.getElementById("freshMemesBanner");
      const countEl = document.getElementById("freshMemesCount");
      if (countEl) countEl.textContent = `+${newOnes.length}`;
      banner?.classList.add("show");
    }
  } catch (_) {}
}

async function handleTargetMemeDeepLink(memeId) {
  const slot = document.getElementById("deepLinkBannerContainer");
  if (!slot || !memeId) {
    renderStream();
    return;
  }

  let target = state.items.find((x) => x.id === memeId);
  if (!target) {
    try {
      if (!state.archiveItems) {
        const res = await fetch(`/data/humor-archive.json?v=${Math.floor(Date.now() / 600000)}`);
        if (res.ok) {
          const arch = await res.json();
          state.archiveItems = arch.items || [];
        }
      }
      if (state.archiveItems) {
        target = state.archiveItems.find((x) => x.id === memeId);
      }
    } catch (_) {}
  }

  if (!target) {
    slot.innerHTML = `
      <div class="deep-link-banner">
        <span>🔎 No encontramos ese meme en el archivo reciente. Aquí tienes lo último del feed.</span>
        <button type="button" id="dismissDeepLinkBtn">Cerrar ✕</button>
      </div>
    `;
    renderStream();
    return;
  }

  state.deepLinkItem = target;
  slot.innerHTML = `
    <div class="deep-link-banner">
      <span>📌 <strong>Meme compartido</strong> en primer plano</span>
      <button type="button" id="dismissDeepLinkBtn">Ocultar ✕</button>
    </div>
  `;
  renderStream();
}

/* ==========================================================================
   LIGHTBOX & MODALS
   ========================================================================== */

function openLightbox(memeId) {
  const modal = document.getElementById("humorLightboxModal");
  if (!modal) return;
  let idx = state.currentVisibleList.findIndex((x) => x.id === memeId);
  const item = idx !== -1 ? state.currentVisibleList[idx] : state.items.find((x) => x.id === memeId);
  if (!item) return;

  state.lightboxIndex = idx;
  renderLightboxItem(item);
  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function renderLightboxItem(item) {
  const metaEl = document.getElementById("lightboxMeta");
  const stageEl = document.getElementById("lightboxMediaStage");
  const titleEl = document.getElementById("lightboxTitle");
  const saveBtn = document.getElementById("lightboxSaveBtn");
  const seenBtn = document.getElementById("lightboxSeenBtn");
  const shareBtn = document.getElementById("lightboxShareBtn");
  const origLink = document.getElementById("lightboxOriginalLink");

  if (metaEl) {
    const icon = SOURCE_BADGES[item.sourceId] || "😂";
    const cat = CATEGORY_META[item.category] || "Humor";
    metaEl.textContent = `${icon} ${item.sourceName} · ${cat} · ${formatRelativeTime(item.publishedAt || item.firstSeenAt)}`;
  }

  if (stageEl) {
    if (item.mediaType === "video" && item.videoUrl) {
      stageEl.innerHTML = `
        <video src="${escapeHtml(item.videoUrl)}" ${item.mediaUrl ? `poster="${escapeHtml(item.mediaUrl)}"` : ""} controls autoplay playsinline loop></video>
      `;
    } else {
      stageEl.innerHTML = `
        <img src="${escapeHtml(item.mediaUrl)}" alt="${escapeHtml(item.title || item.sourceName)}" referrerpolicy="no-referrer" />
      `;
    }
  }

  if (titleEl) {
    titleEl.textContent = item.title || `${item.sourceName}`;
  }
  if (saveBtn) {
    const saved = state.savedIds.has(item.id);
    saveBtn.textContent = saved ? "🔖 Guardado" : "🔖 Guardar";
    saveBtn.classList.toggle("saved", saved);
    saveBtn.setAttribute("data-lightbox-id", item.id);
  }
  if (seenBtn) {
    const seen = state.seenIds.has(item.id);
    seenBtn.textContent = seen ? "✓ Visto" : "👁️ Marcar visto";
    seenBtn.classList.toggle("seen-done", seen);
    seenBtn.setAttribute("data-lightbox-id", item.id);
  }
  if (shareBtn) {
    shareBtn.setAttribute("data-lightbox-id", item.id);
  }
  if (origLink) {
    origLink.href = item.postUrl || item.sourceSite || "#";
  }

  markAsSeen(item.id, { recordSession: true });
}

function stepLightbox(delta) {
  if (!state.currentVisibleList.length || state.lightboxIndex < 0) return;
  const next = state.lightboxIndex + delta;
  if (next < 0 || next >= state.currentVisibleList.length) return;
  state.lightboxIndex = next;
  renderLightboxItem(state.currentVisibleList[next]);
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.add("hidden");
  if (modalId === "humorLightboxModal") {
    const stageEl = document.getElementById("lightboxMediaStage");
    if (stageEl) stageEl.innerHTML = "";
    state.lightboxIndex = -1;
  }
  const anyOpen = document.querySelector(".modal-backdrop:not(.hidden)");
  if (!anyOpen) {
    document.body.style.overflow = "";
  }
}

function openShieldModal() {
  const modal = document.getElementById("humorShieldModal");
  if (!modal) return;

  const countEl = document.getElementById("shieldBlockedCountVal");
  const rulesEl = document.getElementById("shieldRulesCountVal");
  const customListEl = document.getElementById("customBlockedWordsList");
  const defaultCloudEl = document.getElementById("defaultNoiseGroupsCloud");
  const examplesEl = document.getElementById("blockedExamplesList");

  if (countEl) countEl.textContent = getEffectiveBlockedCount();
  if (rulesEl) rulesEl.textContent = BASE_NOISE_GROUPS.length;

  if (customListEl) {
    customListEl.innerHTML = state.customBlockedWords.length
      ? state.customBlockedWords
          .map(
            (w) => `
          <span class="blocked-tag">
            ${escapeHtml(w)}
            <button type="button" data-remove-custom-block="${escapeHtml(w)}" title="Quitar">✕</button>
          </span>`
          )
          .join("")
      : '<span style="font-size:0.8rem;color:var(--text-muted);">Sin palabras extra agregadas aún.</span>';
  }

  if (defaultCloudEl) {
    defaultCloudEl.innerHTML = BASE_NOISE_GROUPS.map(
      (g) => `<span class="blocked-tag">${escapeHtml(g.name)}</span>`
    ).join("");
  }

  if (examplesEl) {
    const examples = [...state.blockedExamples];
    examplesEl.innerHTML = examples.length
      ? examples
          .slice(0, 12)
          .map(
            (ex) => `
          <li>
            <strong>${escapeHtml(ex.source)}:</strong> ${escapeHtml(ex.title)}
            <span style="color:var(--text-muted);font-size:0.74rem;"> (${escapeHtml(ex.reason)})</span>
          </li>`
          )
          .join("")
      : "<li>No se detectó ruido reciente en este ciclo.</li>";
  }

  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function openSourcesModal() {
  const modal = document.getElementById("humorSourcesModal");
  if (!modal) return;

  const seenCountEl = document.getElementById("seenHistoryCountText");
  const summaryPill = document.getElementById("sourcesSummaryPill");
  const gridEl = document.getElementById("humorSourcesGrid");

  if (seenCountEl) {
    seenCountEl.textContent = `${state.seenIds.size} memes marcados como vistos`;
  }

  const statsMap = new Map(state.sourceStats.map((s) => [s.id, s]));
  const activeCount = state.sources.filter((s) => !state.disabledSources.has(s.id)).length;
  if (summaryPill) {
    summaryPill.textContent = `${activeCount}/${state.sources.length} activas`;
  }

  const regionLabels = { chile: "🇨🇱 Chile", latam: "🌎 LatAm", es: "🇪🇸 Español", global: "🌍 Global" };

  if (gridEl) {
    gridEl.innerHTML = state.sources
      .map((src) => {
        const stat = statsMap.get(src.id) || {};
        const isOn = !state.disabledSources.has(src.id);
        const icon = SOURCE_BADGES[src.id] || "😂";
        const statusIcon = stat.status === "ok" ? "●" : "○";
        const countLabel = typeof stat.count === "number" ? `${stat.count} items` : "—";
        return `
          <div class="source-dir-card ${isOn ? "" : "disabled-source"}">
            <div class="source-dir-top">
              <span>${icon} ${escapeHtml(src.name)}</span>
              <button type="button" class="source-toggle-btn ${isOn ? "is-on" : ""}" data-toggle-source="${escapeHtml(src.id)}">
                ${isOn ? "ON" : "OFF"}
              </button>
            </div>
            <div class="source-dir-meta">
              <span>${regionLabels[src.region] || "🌍"}</span>
              <span>${statusIcon} ${countLabel}</span>
            </div>
          </div>
        `;
      })
      .join("");
  }

  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

async function shareMeme(item) {
  if (!item) return;
  const shareUrl = `${CANONICAL_HUMOR_URL}?m=${encodeURIComponent(item.id)}`;
  const shareText = item.title ? `${item.title} — vía Pulso Humor` : `Meme vía Pulso Humor (${item.sourceName})`;

  if (navigator.share) {
    try {
      await navigator.share({ title: shareText, url: shareUrl });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }

  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast("🔗 Enlace copiado al portapapeles");
  } catch (_) {
    showToast("Enlace listo: " + shareUrl);
  }
}

function toggleSaveMeme(id) {
  if (!id) return;
  if (state.savedIds.has(id)) {
    state.savedIds.delete(id);
    showToast("Quitado de guardados");
  } else {
    state.savedIds.add(id);
    showToast("🔖 Guardado para después");
  }
  writeJsonStorage(STORAGE_KEYS.saved, Array.from(state.savedIds));

  document.querySelectorAll(`[data-toggle-save="${CSS.escape(id)}"]`).forEach((btn) => {
    const saved = state.savedIds.has(id);
    btn.classList.toggle("saved", saved);
    btn.textContent = saved ? "🔖 Guardado" : "🔖 Guardar";
  });
  const lbSave = document.getElementById("lightboxSaveBtn");
  if (lbSave && lbSave.getAttribute("data-lightbox-id") === id) {
    const saved = state.savedIds.has(id);
    lbSave.classList.toggle("saved", saved);
    lbSave.textContent = saved ? "🔖 Guardado" : "🔖 Guardar";
  }

  if (state.mainFilter === "saved" && !state.savedIds.has(id)) {
    const card = document.getElementById(`meme-${id}`);
    card?.classList.add("meme-dismissing");
    setTimeout(() => renderStream(), 200);
  } else {
    renderFilterBars();
  }
}

function toggleManualSeen(id) {
  if (!id) return;
  const card = document.getElementById(`meme-${id}`);
  if (state.seenIds.has(id) && state.mainFilter === "seen") {
    unmarkSeen(id);
    showToast("Movido nuevamente a Sin ver");
    card?.classList.add("meme-dismissing");
    setTimeout(() => renderStream(), 220);
    return;
  }

  markAsSeen(id, { recordSession: false });
  state.sessionSeenIds.delete(id);
  updateFlushSeenPill();

  if (state.mainFilter === "unseen" && card) {
    const removedIdx = parseInt(card.getAttribute("data-slide-idx"), 10);
    card.classList.add("meme-dismissing");
    showToast("✓ Marcado como visto");
    setTimeout(() => {
      card.remove();
      state.currentVisibleList = state.currentVisibleList.filter((x) => x.id !== id);
      state.renderedCount = Math.max(0, state.renderedCount - 1);
      reindexRenderedCards();

      if (!state.currentVisibleList.length) {
        renderStream();
        return;
      }

      if (state.renderedCount < state.currentVisibleList.length && state.renderedCount < BATCH_SIZE) {
        appendNextBatch();
      }
      renderFilterBars();
      updateStatusBar();

      if (isHorizontal()) {
        const nextIdx = Math.min(
          Number.isNaN(removedIdx) ? state.activeSlideIndex : removedIdx,
          state.currentVisibleList.length - 1
        );
        setActiveSlideCard(nextIdx);
        document
          .querySelector(`#humorStreamContainer .meme-card[data-slide-idx="${nextIdx}"]`)
          ?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    }, 220);
  } else {
    document.querySelectorAll(`[data-mark-seen="${CSS.escape(id)}"]`).forEach((btn) => {
      btn.classList.add("seen-done");
      btn.textContent = "✓ Visto";
    });
    renderFilterBars();
    updateStatusBar();
    showToast("✓ Marcado como visto");
  }
}

function shuffleCurrentOrder() {
  const eligible = getEligibleItems(true);
  const ids = eligible.map((x) => x.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  state.shuffledOrderIds = ids;
  renderStream();
  showToast("🎲 Orden mezclado");
}

function getActiveItemId() {
  if (isHorizontal()) {
    const activeItem = state.currentVisibleList[state.activeSlideIndex];
    return activeItem ? activeItem.id : null;
  }
  return getCurrentCenterCardId();
}

function getCurrentCenterCardId() {
  const cards = Array.from(document.querySelectorAll(".humor-stream .meme-card"));
  if (!cards.length) return null;
  const mid = window.innerHeight * 0.4;
  let best = cards[0];
  let bestDist = Infinity;
  for (const c of cards) {
    const rect = c.getBoundingClientRect();
    const dist = Math.abs(rect.top + rect.height / 2 - mid);
    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }
  return best ? best.getAttribute("data-meme-id") : null;
}

function jumpCard(delta) {
  const cards = Array.from(document.querySelectorAll(".humor-stream .meme-card"));
  if (!cards.length) return;
  const currentId = getCurrentCenterCardId();
  const idx = cards.findIndex((c) => c.getAttribute("data-meme-id") === currentId);
  const nextIdx = Math.max(0, Math.min(cards.length - 1, (idx < 0 ? 0 : idx) + delta));
  cards[nextIdx].scrollIntoView({ behavior: "smooth", block: "center" });
}

function bindEvents() {
  document.getElementById("themeToggleBtn")?.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(STORAGE_KEYS.theme, next);
    updateThemeButton();
  });

  document.getElementById("reloadHumorBtn")?.addEventListener("click", async () => {
    state.sessionSeenIds.clear();
    state.shuffledOrderIds = null;
    showToast("Buscando memes nuevos... 🔄");
    await loadHumorFeed(true);
  });

  document.getElementById("applyFreshMemesBtn")?.addEventListener("click", () => {
    if (state.pendingFreshPayload) {
      applyFeedPayload(state.pendingFreshPayload);
      state.pendingFreshPayload = null;
      state.sessionSeenIds.clear();
      document.getElementById("freshMemesBanner")?.classList.remove("show");
      renderStream();
      showToast("✨ Feed actualizado");
    }
  });

  document.getElementById("shieldModalBtn")?.addEventListener("click", openShieldModal);
  document.getElementById("sourcesModalBtn")?.addEventListener("click", openSourcesModal);

  const searchDrawer = document.getElementById("searchDrawer");
  const searchInput = document.getElementById("humorSearchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  const filtersDrawer = document.getElementById("humorFiltersDrawer");
  const filtersToggleBtn = document.getElementById("filtersToggleBtn");

  const setFiltersDrawerOpen = (open) => {
    if (!filtersDrawer || !filtersToggleBtn) return;
    filtersDrawer.classList.toggle("hidden", !open);
    filtersToggleBtn.setAttribute("aria-expanded", String(open));
    filtersToggleBtn.classList.toggle("is-open", open);
  };

  filtersToggleBtn?.addEventListener("click", () => {
    const willOpen = filtersDrawer?.classList.contains("hidden");
    if (willOpen) searchDrawer?.classList.add("hidden");
    setFiltersDrawerOpen(Boolean(willOpen));
  });

  document.getElementById("searchToggleBtn")?.addEventListener("click", () => {
    const willOpen = searchDrawer?.classList.contains("hidden");
    if (willOpen) setFiltersDrawerOpen(false);
    searchDrawer?.classList.toggle("hidden");
    if (willOpen) searchInput?.focus();
  });

  document.getElementById("closeSearchBtn")?.addEventListener("click", () => {
    searchDrawer?.classList.add("hidden");
    if (searchInput) searchInput.value = "";
    state.searchQuery = "";
    clearSearchBtn?.classList.add("hidden");
    renderStream();
  });

  searchInput?.addEventListener("input", (e) => {
    state.searchQuery = e.target.value.trim();
    clearSearchBtn?.classList.toggle("hidden", !state.searchQuery);
    renderStream();
  });

  clearSearchBtn?.addEventListener("click", () => {
    if (searchInput) searchInput.value = "";
    state.searchQuery = "";
    clearSearchBtn?.classList.add("hidden");
    renderStream();
  });

  document.getElementById("shuffleBtn")?.addEventListener("click", shuffleCurrentOrder);

  document.getElementById("viewModeToggleBtn")?.addEventListener("click", () => {
    state.viewMode = isHorizontal() ? "vertical" : "horizontal";
    localStorage.setItem(STORAGE_KEYS.viewMode, state.viewMode);
    renderStream();
    showToast(isHorizontal() ? "↔ Tarjetas horizontales" : "↕ Scroll vertical");
  });

  document.getElementById("deckPrevBtn")?.addEventListener("click", () => stepSlide(-1));
  document.getElementById("deckNextBtn")?.addEventListener("click", () => stepSlide(1));

  const streamEl = document.getElementById("humorStreamContainer");
  streamEl?.addEventListener(
    "wheel",
    (e) => {
      if (!isHorizontal()) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && Math.abs(e.deltaY) >= 8) {
        e.preventDefault();
        const now = performance.now();
        if (now - lastWheelStepTs < 260) return;
        lastWheelStepTs = now;
        stepSlide(e.deltaY > 0 ? 1 : -1);
      }
    },
    { passive: false }
  );

  let scrollSyncTimer = null;
  streamEl?.addEventListener(
    "scroll",
    () => {
      if (!isHorizontal()) return;
      clearTimeout(scrollSyncTimer);
      scrollSyncTimer = setTimeout(syncActiveSlideFromTrackCenter, 80);
    },
    { passive: true }
  );

  document.getElementById("flushSessionSeenBtn")?.addEventListener("click", () => {
    state.sessionSeenIds.clear();
    renderStream();
    showToast("🧹 Memes recién vistos ocultados");
  });

  document.getElementById("addCustomBlockForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("customBlockInput");
    const val = (input?.value || "").trim().toLowerCase();
    if (!val) return;
    if (!state.customBlockedWords.includes(val)) {
      state.customBlockedWords.push(val);
      writeJsonStorage(STORAGE_KEYS.customBlocked, state.customBlockedWords);
    }
    if (input) input.value = "";
    openShieldModal();
    renderStream();
    showToast(`🛡️ "${val}" bloqueado`);
  });

  document.getElementById("resetSeenHistoryBtn")?.addEventListener("click", () => {
    state.seenOrdered = [];
    state.seenIds.clear();
    state.sessionSeenIds.clear();
    persistSeenIds();
    openSourcesModal();
    renderStream();
    showToast("Historial de vistos reiniciado");
  });

  document.getElementById("lightboxPrevBtn")?.addEventListener("click", () => stepLightbox(-1));
  document.getElementById("lightboxNextBtn")?.addEventListener("click", () => stepLightbox(1));

  document.getElementById("lightboxSaveBtn")?.addEventListener("click", (e) => {
    const id = e.currentTarget.getAttribute("data-lightbox-id");
    if (id) toggleSaveMeme(id);
  });

  document.getElementById("lightboxSeenBtn")?.addEventListener("click", (e) => {
    const id = e.currentTarget.getAttribute("data-lightbox-id");
    if (id) {
      markAsSeen(id, { recordSession: true });
      e.currentTarget.textContent = "✓ Visto";
      e.currentTarget.classList.add("seen-done");
      showToast("✓ Marcado como visto");
    }
  });

  document.getElementById("lightboxShareBtn")?.addEventListener("click", (e) => {
    const id = e.currentTarget.getAttribute("data-lightbox-id");
    const item = state.items.find((x) => x.id === id) || state.deepLinkItem;
    if (item) shareMeme(item);
  });

  document.addEventListener("click", (e) => {
    const inactiveHorizontalCard = e.target.closest(".humor-stream.mode-horizontal .meme-card:not(.is-active-slide)");
    if (inactiveHorizontalCard) {
      e.preventDefault();
      e.stopPropagation();
      const idx = parseInt(inactiveHorizontalCard.getAttribute("data-slide-idx"), 10);
      if (!Number.isNaN(idx)) scrollToSlide(idx);
      return;
    }

    const closeTarget = e.target.closest("[data-close-modal]");
    if (closeTarget) {
      closeModal(closeTarget.getAttribute("data-close-modal"));
      return;
    }

    if (e.target.classList && e.target.classList.contains("modal-backdrop")) {
      closeModal(e.target.id);
      return;
    }

    const mainBtn = e.target.closest("[data-main-filter]");
    if (mainBtn) {
      state.mainFilter = mainBtn.getAttribute("data-main-filter");
      state.sessionSeenIds.clear();
      if (mainBtn.closest("#humorFiltersDrawer")) setFiltersDrawerOpen(false);
      renderStream();
      return;
    }

    const catBtn = e.target.closest("[data-category-filter]");
    if (catBtn) {
      state.categoryFilter = catBtn.getAttribute("data-category-filter");
      if (catBtn.closest("#humorFiltersDrawer")) setFiltersDrawerOpen(false);
      renderStream();
      return;
    }

    const cardCatPill = e.target.closest("[data-filter-cat]");
    if (cardCatPill) {
      const cat = cardCatPill.getAttribute("data-filter-cat");
      state.categoryFilter = state.categoryFilter === cat ? "all" : cat;
      renderStream();
      return;
    }

    const saveBtn = e.target.closest("[data-toggle-save]");
    if (saveBtn) {
      toggleSaveMeme(saveBtn.getAttribute("data-toggle-save"));
      return;
    }

    const seenBtn = e.target.closest("[data-mark-seen]");
    if (seenBtn) {
      toggleManualSeen(seenBtn.getAttribute("data-mark-seen"));
      return;
    }

    const shareBtn = e.target.closest("[data-share-meme]");
    if (shareBtn) {
      const id = shareBtn.getAttribute("data-share-meme");
      const item =
        state.items.find((x) => x.id === id) ||
        (state.archiveItems || []).find((x) => x.id === id) ||
        (state.deepLinkItem && state.deepLinkItem.id === id ? state.deepLinkItem : null);
      shareMeme(item);
      return;
    }

    const soundBtn = e.target.closest("[data-toggle-sound]");
    if (soundBtn) {
      state.userMuted = !state.userMuted;
      const vidId = soundBtn.getAttribute("data-toggle-sound");
      document.querySelectorAll("video[data-meme-video]").forEach((v) => {
        v.muted = state.userMuted;
        if (v.getAttribute("data-meme-id") === vidId && v.paused) {
          v.play().catch(() => {});
        }
      });
      document.querySelectorAll("[data-toggle-sound]").forEach((b) => {
        b.textContent = state.userMuted ? "🔇 Sin audio" : "🔊 Con audio";
      });
      return;
    }

    const lbTrigger = e.target.closest("[data-open-lightbox]");
    if (lbTrigger) {
      openLightbox(lbTrigger.getAttribute("data-open-lightbox"));
      return;
    }

    const removeBlock = e.target.closest("[data-remove-custom-block]");
    if (removeBlock) {
      const word = removeBlock.getAttribute("data-remove-custom-block");
      state.customBlockedWords = state.customBlockedWords.filter((w) => w !== word);
      writeJsonStorage(STORAGE_KEYS.customBlocked, state.customBlockedWords);
      openShieldModal();
      renderStream();
      return;
    }

    const toggleSrc = e.target.closest("[data-toggle-source]");
    if (toggleSrc) {
      const srcId = toggleSrc.getAttribute("data-toggle-source");
      if (state.disabledSources.has(srcId)) {
        state.disabledSources.delete(srcId);
      } else {
        state.disabledSources.add(srcId);
      }
      writeJsonStorage(STORAGE_KEYS.disabledSources, Array.from(state.disabledSources));
      openSourcesModal();
      renderStream();
      return;
    }

    if (e.target.id === "dismissDeepLinkBtn") {
      state.deepLinkItem = null;
      state.targetMemeId = null;
      document.getElementById("deepLinkBannerContainer").innerHTML = "";
      renderStream();
      return;
    }

    if (e.target.id === "emptyResetSearchBtn") {
      if (searchInput) searchInput.value = "";
      state.searchQuery = "";
      clearSearchBtn?.classList.add("hidden");
      renderStream();
      return;
    }

    if (e.target.id === "retryLoadHumorBtn") {
      loadHumorFeed(true);
    }
  });

  document.addEventListener("keydown", (e) => {
    const activeTag = (document.activeElement?.tagName || "").toLowerCase();
    const isTyping = activeTag === "input" || activeTag === "textarea";

    if (e.key === "Escape") {
      const openModal = document.querySelector(".modal-backdrop:not(.hidden)");
      if (openModal) {
        closeModal(openModal.id);
        return;
      }
      if (!searchDrawer?.classList.contains("hidden")) {
        searchDrawer.classList.add("hidden");
      }
      if (!filtersDrawer?.classList.contains("hidden")) {
        setFiltersDrawerOpen(false);
      }
      return;
    }

    const lightboxOpen = !document.getElementById("humorLightboxModal")?.classList.contains("hidden");
    if (lightboxOpen) {
      if (e.key === "ArrowLeft") stepLightbox(-1);
      if (e.key === "ArrowRight") stepLightbox(1);
      return;
    }

    if (isTyping || document.querySelector(".modal-backdrop:not(.hidden)")) return;

    if (e.key === "ArrowRight" || e.key === "j") {
      if (isHorizontal()) {
        e.preventDefault();
        stepSlide(1);
      } else {
        jumpCard(1);
      }
      return;
    }

    if (e.key === "ArrowLeft" || e.key === "k") {
      if (isHorizontal()) {
        e.preventDefault();
        stepSlide(-1);
      } else {
        jumpCard(-1);
      }
      return;
    }

    if (e.key === "s") {
      const id = getActiveItemId();
      if (id) toggleSaveMeme(id);
      return;
    }

    if (e.key === "v") {
      const id = getActiveItemId();
      if (id) toggleManualSeen(id);
      return;
    }

    if (e.key === "Enter" && isHorizontal() && activeTag === "body") {
      const id = getActiveItemId();
      if (id) openLightbox(id);
    }
  });
}

async function initHumorApp() {
  setupTheme();
  bindEvents();
  await loadHumorFeed(false);
  setInterval(checkFreshHumorBackground, 5 * 60 * 1000);
}

document.addEventListener("DOMContentLoaded", initHumorApp);

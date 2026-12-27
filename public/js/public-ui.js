// وظيفة الملف: تحديث بيانات الورشة وتبويبات الأصناف وبطاقات الأعمال وخريطة الموقع مع عارض صور ملء الشاشة وتقليب ورجوع سلس.

import {
  loadShopInfo,
  loadCategories,
  loadWorks,
  recordVisitOnce,
} from "./catalog.js";

let allCategories = [];
let allWorks = [];
let activeCategoryId = "all";

let modalImages = [];
let modalIndex = 0;
let modalHistoryActive = false;
let touchStartX = 0;

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function safeUrl(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed || trimmed === "[object Object]") return "";
  return trimmed;
}

function normalizeWork(rawWork = {}) {
  const rawImages = Array.isArray(rawWork.images) ? rawWork.images : [];
  const legacyImagesObj =
    !Array.isArray(rawWork.images) &&
    rawWork.images &&
    typeof rawWork.images === "object"
      ? rawWork.images
      : null;

  const title =
    typeof rawWork.title === "string" && rawWork.title.trim()
      ? rawWork.title.trim()
      : typeof legacyImagesObj?.title === "string"
        ? legacyImagesObj.title.trim()
        : "";

  const coverImage =
    typeof rawWork.coverImage === "string" && rawWork.coverImage.trim()
      ? rawWork.coverImage.trim()
      : typeof legacyImagesObj?.coverImage === "string"
        ? legacyImagesObj.coverImage.trim()
        : rawImages[0] || "";

  const description =
    typeof rawWork.description === "string" && rawWork.description.trim()
      ? rawWork.description.trim()
      : typeof legacyImagesObj?.description === "string"
        ? legacyImagesObj.description.trim()
        : "";

  return {
    ...rawWork,
    title,
    coverImage,
    description,
    images: rawImages,
  };
}

function fallbackImageDataUri(label = "عمل معدني") {
  const safeLabel = escapeHtml(label).slice(0, 28);
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#18181b"/>
          <stop offset="100%" stop-color="#09090b"/>
        </linearGradient>
      </defs>
      <rect width="800" height="500" fill="url(#bg)"/>
      <path d="M0 90H800M0 250H800M0 410H800M160 0V500M400 0V500M640 0V500" stroke="#27272a" stroke-width="1"/>
      <rect x="240" y="165" width="320" height="170" rx="18" fill="#18181b" stroke="#991b1b" stroke-opacity="0.55" stroke-width="2"/>
      <text x="400" y="242" text-anchor="middle" fill="#e4e4e7" font-family="Cairo, Tahoma, sans-serif" font-size="28" font-weight="bold">${safeLabel}</text>
      <text x="400" y="284" text-anchor="middle" fill="#a1a1aa" font-family="Cairo, Tahoma, sans-serif" font-size="16">معاينة افتراضية</text>
    </svg>
  `.trim();
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function setWhatsappLabel(el) {
  const labelEl = el.querySelector("span");
  if (labelEl) {
    labelEl.textContent = "واتساب";
  } else if (!el.querySelector("svg")) {
    el.textContent = "واتساب";
  }
}

function extractMapDestination(shop = {}) {
  const rawMapLink = safeUrl(shop.location?.mapLink || shop.mapUrl);
  const rawEmbedLink = safeUrl(shop.location?.mapEmbedUrl);
  const addressText =
    typeof shop.location?.address === "string"
      ? shop.location.address.trim()
      : typeof shop.address === "string"
        ? shop.address.trim()
        : "";

  const candidates = [rawMapLink, rawEmbedLink].filter(Boolean);

  for (const candidate of candidates) {
    try {
      const u = new URL(candidate);

      // 1) البحث عن إحداثيات صريحة في الرابط مثل !3d33.520598!4d36.385381
      const dMatch = candidate.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
      if (dMatch) return `${dMatch[1]},${dMatch[2]}`;

      // 2) البحث عن @lat,lng
      const atMatch = u.pathname.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
      if (atMatch) return `${atMatch[1]},${atMatch[2]}`;

      // 3) البحث عن q أو query أو destination
      const paramDest =
        u.searchParams.get("q") ||
        u.searchParams.get("query") ||
        u.searchParams.get("destination");
      if (paramDest && paramDest.trim()) return paramDest.trim();

      // 4) تجاهل الروابط المختصرة maps.app.goo.gl / goo.gl في التضمين والاعتماد على العنوان
      const isShortLink =
        u.hostname === "maps.app.goo.gl" || u.hostname === "goo.gl";
      if (!isShortLink) {
        return candidate;
      }
    } catch (_) {}
  }

  return addressText;
}

function renderShopInfo(shop) {
  if (!shop) return;

  if (typeof shop.name === "string" && shop.name.trim()) {
    document.title = shop.name.trim();
  }

  const setStoreText = (attr, value) => {
    if (typeof value !== "string" || !value.trim()) return;
    document.querySelectorAll(`[data-store="${attr}"]`).forEach((el) => {
      el.textContent = value.trim();
    });
  };

  setStoreText("shop-name", shop.name);
  setStoreText("header-subtitle", shop.headerSubtitle);
  setStoreText("hero-badge", shop.heroBadge);
  setStoreText("hero-title-start", shop.heroTitleStart);
  setStoreText("hero-title-highlight", shop.heroTitleHighlight);
  setStoreText("hero-title-end", shop.heroTitleEnd);
  setStoreText("hero-desc", shop.heroDesc);
  setStoreText("shop-about", shop.about);

  document.querySelectorAll('[data-store="shop-phone"]').forEach((el) => {
    const phone = typeof shop.phone === "string" ? shop.phone.trim() : "";
    if (!phone) return;
    el.textContent = phone;
    if (el.tagName === "A") el.href = `tel:${phone}`;
  });

  document.querySelectorAll('[data-store="shop-whatsapp"]').forEach((el) => {
    const digits = String(shop.whatsapp || "").replace(/[^\d]/g, "");
    if (el.tagName === "A" && digits) {
      el.href = `https://wa.me/${digits}`;
      setWhatsappLabel(el);
    }
  });

  const addressText =
    typeof shop.location?.address === "string"
      ? shop.location.address.trim()
      : typeof shop.address === "string"
        ? shop.address.trim()
        : "";

  document.querySelectorAll('[data-store="shop-address"]').forEach((el) => {
    if (addressText) el.textContent = addressText;
  });

  document.querySelectorAll('[data-store="shop-hours"]').forEach((el) => {
    const days =
      typeof shop.workingHours?.days === "string"
        ? shop.workingHours.days.trim()
        : "";
    const hours =
      typeof shop.workingHours?.hours === "string"
        ? shop.workingHours.hours.trim()
        : "";
    const fallbackHours =
      typeof shop.workingHours === "string" ? shop.workingHours.trim() : "";
    const combined = [days, hours].filter(Boolean).join(" · ") || fallbackHours;
    if (combined) el.textContent = combined;
  });

  const destination = extractMapDestination(shop);
  const rawMapLink = safeUrl(shop.location?.mapLink || shop.mapUrl);

  const embedUrl = destination
    ? `https://www.google.com/maps?q=${encodeURIComponent(destination)}&z=17&output=embed`
    : "";

  const directionsUrl = destination
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
    : rawMapLink;

  document.querySelectorAll('[data-store="shop-map"]').forEach((iframe) => {
    if (iframe.tagName !== "IFRAME") return;
    if (embedUrl) {
      iframe.src = embedUrl;
      iframe.classList.remove("hidden");
    } else {
      iframe.removeAttribute("src");
      iframe.classList.add("hidden");
    }
  });

  document.querySelectorAll('[data-store="shop-map-empty"]').forEach((el) => {
    el.classList.toggle("hidden", Boolean(embedUrl));
  });

  document.querySelectorAll('[data-store="shop-map-link"]').forEach((el) => {
    if (el.tagName !== "A" || !directionsUrl) return;
    el.href = directionsUrl;
    el.target = "_blank";
    el.rel = "noopener noreferrer";
    el.classList.remove("hidden");
  });

  document.querySelectorAll('[data-store="shop-logo"]').forEach((el) => {
    if (el.tagName !== "IMG") return;
    const logoUrl = safeUrl(shop.logo);
    if (!logoUrl) {
      el.removeAttribute("src");
      el.style.display = "none";
      return;
    }
    el.onerror = () => {
      el.style.display = "none";
    };
    el.style.display = "";
    el.src = logoUrl;
  });
}

function renderCategories() {
  const container = document.querySelector('[data-store="categories-list"]');
  if (!container || !allCategories.length) return;

  const baseTab =
    "px-4 sm:px-5 py-2 rounded-full text-sm font-bold border transition-all cursor-pointer whitespace-nowrap";
  const activeTab =
    "bg-forge-700 border-forge-600 text-white shadow-lg shadow-forge-900/30";
  const idleTab =
    "bg-steel-900 border-steel-800 text-zinc-300 hover:text-white hover:border-steel-600";

  const allTab = `<button type="button" class="${baseTab} ${activeCategoryId === "all" ? activeTab : idleTab}" data-category-id="all">الكل</button>`;
  const tabs = allCategories
    .map((cat) => {
      const isActive = activeCategoryId === cat.id;
      return `<button type="button" class="${baseTab} ${isActive ? activeTab : idleTab}" data-category-id="${escapeHtml(cat.id)}">${escapeHtml(cat.name || "")}</button>`;
    })
    .join("");

  container.innerHTML = allTab + tabs;
}

function renderWorks() {
  const container = document.querySelector('[data-store="works-list"]');
  if (!container) return;

  if (!allWorks.length) {
    container.innerHTML =
      "<p class='col-span-full text-center text-zinc-400 py-8'>لا توجد أعمال مضافة حالياً.</p>";
    return;
  }

  const categoryNames = new Map(allCategories.map((c) => [c.id, c.name]));
  const items =
    activeCategoryId === "all"
      ? allWorks
      : allWorks.filter((w) => w.categoryId === activeCategoryId);

  if (!items.length) {
    container.innerHTML =
      "<p class='col-span-full text-center text-zinc-400 py-8'>لا توجد أعمال ضمن هذا الصنف حالياً.</p>";
    return;
  }

  container.innerHTML = items
    .map((rawWork) => {
      const work = normalizeWork(rawWork);
      const imgUrl =
        safeUrl(work.coverImage) ||
        safeUrl(work.images?.[0]) ||
        fallbackImageDataUri(work.title || "عمل");
      return `
        <article data-work-id="${escapeHtml(work.id)}" class="brushed-card rounded-2xl overflow-hidden cursor-pointer flex flex-col group">
          <div class="h-52 bg-steel-950 border-b border-steel-800/80 overflow-hidden relative">
            <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(work.title || "")}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
            <span class="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-steel-900/90 border border-steel-700 text-[11px] font-bold text-zinc-300">
              ${escapeHtml(categoryNames.get(work.categoryId) || "عمل معدني")}
            </span>
          </div>
          <div class="p-5 flex-1 flex flex-col gap-2">
            <h3 class="text-lg font-bold text-zinc-100 group-hover:text-white transition-colors">${escapeHtml(work.title || "عمل بدون عنوان")}</h3>
            <p class="text-xs sm:text-sm text-zinc-400 leading-relaxed">${escapeHtml(work.description || "")}</p>
          </div>
        </article>
      `;
    })
    .join("");
}

function getWorkImages(rawWork) {
  const work = normalizeWork(rawWork);
  const candidates = [
    ...work.images,
    ...(Array.isArray(work.gallery) ? work.gallery : []),
    work.coverImage,
    work.image,
  ];
  const unique = [...new Set(candidates.map(safeUrl).filter(Boolean))];
  return unique.length ? unique : [fallbackImageDataUri(work.title || "عمل")];
}

function renderModalSlide() {
  const modal = document.querySelector('[data-store="work-modal"]');
  if (!modal || !modalImages.length) return;

  const imgEl = modal.querySelector('[data-store="modal-image"]');
  const counterEl = modal.querySelector('[data-store="modal-counter"]');
  const prevBtn = modal.querySelector('[data-store="modal-prev"]');
  const nextBtn = modal.querySelector('[data-store="modal-next"]');

  const currentUrl = modalImages[modalIndex];
  if (imgEl) {
    imgEl.src = currentUrl;
    imgEl.alt =
      modal.querySelector('[data-store="modal-title"]')?.textContent || "";
  }

  const hasMultiple = modalImages.length > 1;
  if (counterEl) {
    counterEl.textContent = `${modalIndex + 1} / ${modalImages.length}`;
    counterEl.classList.toggle("hidden", !hasMultiple);
  }
  prevBtn?.classList.toggle("hidden", !hasMultiple);
  prevBtn?.classList.toggle("flex", hasMultiple);
  nextBtn?.classList.toggle("hidden", !hasMultiple);
  nextBtn?.classList.toggle("flex", hasMultiple);
}

function stepModalSlide(delta) {
  if (modalImages.length <= 1) return;
  modalIndex = (modalIndex + delta + modalImages.length) % modalImages.length;
  renderModalSlide();
}

function closeWorkModal(fromPopState = false) {
  const modal = document.querySelector('[data-store="work-modal"]');
  if (!modal) return;

  modal.classList.remove("is-open");
  modal.hidden = true;
  document.body.style.overflow = "";
  modalImages = [];
  modalIndex = 0;

  if (!fromPopState && modalHistoryActive) {
    modalHistoryActive = false;
    if (window.history.state && window.history.state.__workLightbox) {
      window.history.back();
    }
  }
}

function openWorkModal(workId) {
  const rawWork = allWorks.find((w) => w.id === workId);
  const modal = document.querySelector('[data-store="work-modal"]');
  if (!rawWork || !modal) return;

  const work = normalizeWork(rawWork);
  modalImages = getWorkImages(work);
  modalIndex = 0;

  const titleEl = modal.querySelector('[data-store="modal-title"]');
  const descEl = modal.querySelector('[data-store="modal-desc"]');
  if (titleEl) titleEl.textContent = work.title || "";
  if (descEl) descEl.textContent = work.description || "";

  renderModalSlide();

  modal.hidden = false;
  modal.classList.add("is-open");
  document.body.style.overflow = "hidden";

  if (!modalHistoryActive) {
    try {
      window.history.pushState({ __workLightbox: true }, "");
      modalHistoryActive = true;
    } catch (_) {}
  }
}

function bindEvents() {
  if (window.__publicUiEventsBound) return;
  window.__publicUiEventsBound = true;

  document.addEventListener("click", (e) => {
    if (e.target.closest('[data-store="modal-close"]')) {
      e.preventDefault();
      e.stopPropagation();
      closeWorkModal(false);
      return;
    }

    if (e.target.closest('[data-store="modal-prev"]')) {
      e.preventDefault();
      e.stopPropagation();
      stepModalSlide(-1);
      return;
    }

    if (e.target.closest('[data-store="modal-next"]')) {
      e.preventDefault();
      e.stopPropagation();
      stepModalSlide(1);
      return;
    }

    const modal = document.querySelector('[data-store="work-modal"]');
    if (modal && !modal.hidden && e.target === modal) {
      closeWorkModal(false);
      return;
    }

    const catBtn = e.target.closest("[data-category-id]");
    if (catBtn) {
      activeCategoryId = catBtn.getAttribute("data-category-id") || "all";
      renderCategories();
      renderWorks();
      return;
    }

    const workCard = e.target.closest("[data-work-id]");
    if (workCard) {
      const workId = workCard.getAttribute("data-work-id");
      if (workId) openWorkModal(workId);
    }
  });

  document.addEventListener(
    "touchstart",
    (e) => {
      const modal = document.querySelector('[data-store="work-modal"]');
      if (!modal || modal.hidden) return;
      touchStartX = e.changedTouches[0]?.clientX || 0;
    },
    { passive: true },
  );

  document.addEventListener(
    "touchend",
    (e) => {
      const modal = document.querySelector('[data-store="work-modal"]');
      if (!modal || modal.hidden) return;
      const endX = e.changedTouches[0]?.clientX || 0;
      const diff = endX - touchStartX;
      if (Math.abs(diff) > 45) {
        stepModalSlide(diff > 0 ? 1 : -1);
      }
    },
    { passive: true },
  );

  document.addEventListener("keydown", (e) => {
    const modal = document.querySelector('[data-store="work-modal"]');
    if (!modal || modal.hidden) return;
    if (e.key === "Escape") closeWorkModal(false);
    if (e.key === "ArrowLeft") stepModalSlide(1);
    if (e.key === "ArrowRight") stepModalSlide(-1);
  });

  window.addEventListener("popstate", () => {
    const modal = document.querySelector('[data-store="work-modal"]');
    if (modal && !modal.hidden) {
      modalHistoryActive = false;
      closeWorkModal(true);
    }
  });
}

async function mountPublicStore() {
  if (window.__publicStoreMounted) return;
  window.__publicStoreMounted = true;

  try {
    const [shop, categories, works] = await Promise.all([
      loadShopInfo(),
      loadCategories(),
      loadWorks(),
    ]);

    allCategories = categories || [];
    allWorks = (works || []).map(normalizeWork);

    renderShopInfo(shop);
    renderCategories();
    renderWorks();
    bindEvents();

    recordVisitOnce().catch((err) => console.warn("تعذر تسجيل الزيارة:", err));
  } catch (err) {
    console.error("خطأ في تحميل بيانات الموقع العام:", err);
  }
}

window.addEventListener("partials:loaded", mountPublicStore);
document.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => {
    if (!window.__publicStoreMounted) mountPublicStore();
  }, 600);
});

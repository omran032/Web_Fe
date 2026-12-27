// وظيفة الملف: تنسيق دورة حياة لوحة الأدمن من تسجيل الدخول حتى إدارة الورشة والأصناف والأعمال وعرض إحصاءات الزيارات.

import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { auth } from "./firebase-admin.js";
import { fetchShopInfo, fillShopForm, saveShopFromForm } from "./admin-shop.js";
import {
  fetchCategoriesAdmin,
  saveCategoryAdmin,
  removeCategoryAdmin,
  fetchWorksAdmin,
  saveWorkAdmin,
  removeWorkAdmin,
} from "./admin-catalog.js";
import { fetchVisitsStats } from "./admin-analytics.js";

let categoriesCache = [];
let worksCache = [];
let activeWorksFilterCategoryId = "all";
let editingWorkCover = "";
let editingWorkImages = [];
let pendingConfirmResolver = null;

function forceScrollToTop(targetEl = null) {
  const run = () => {
    try {
      window.scrollTo(0, 0);
    } catch (_) {}

    const rootTargets = [
      document.scrollingElement,
      document.documentElement,
      document.body,
      document.getElementById("admin-shell"),
      document.querySelector("main"),
      document.querySelector("[data-admin-scroll]"),
    ].filter(Boolean);

    for (const el of rootTargets) {
      el.scrollTop = 0;
    }

    document.querySelectorAll("*").forEach((el) => {
      if (el === document.documentElement || el === document.body) return;
      if (el.scrollTop > 0) {
        el.scrollTop = 0;
      }
    });

    const anchor =
      document.getElementById("admin-toast") ||
      targetEl ||
      document.getElementById("admin-shell");

    if (anchor && typeof anchor.scrollIntoView === "function") {
      try {
        anchor.scrollIntoView({ behavior: "auto", block: "nearest" });
      } catch (_) {}
    }
  };

  run();
  requestAnimationFrame(() => {
    run();
    setTimeout(run, 60);
    setTimeout(run, 220);
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sanitizeHttpsUrl(url) {
  const trimmed = String(url ?? "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.href : "";
  } catch {
    return "";
  }
}

function normalizeWorkDoc(work = {}) {
  const rawImages = Array.isArray(work.images) ? work.images : [];
  const legacyImagesObj =
    !Array.isArray(work.images) &&
    work.images &&
    typeof work.images === "object"
      ? work.images
      : null;

  const title =
    typeof work.title === "string" && work.title.trim()
      ? work.title.trim()
      : typeof legacyImagesObj?.title === "string"
        ? legacyImagesObj.title.trim()
        : "";

  const coverImage =
    typeof work.coverImage === "string" && work.coverImage.trim()
      ? work.coverImage.trim()
      : typeof legacyImagesObj?.coverImage === "string"
        ? legacyImagesObj.coverImage.trim()
        : rawImages[0] || "";

  const description =
    typeof work.description === "string" && work.description.trim()
      ? work.description.trim()
      : typeof legacyImagesObj?.description === "string"
        ? legacyImagesObj.description.trim()
        : "";

  return {
    ...work,
    title,
    coverImage,
    description,
    images: rawImages,
  };
}

function showToast(message, isError = false) {
  const toast = document.getElementById("admin-toast");
  if (!toast) return;
  toast.textContent = message;
  toast.className = `rounded-xl px-4 py-3 text-sm font-bold border ${
    isError
      ? "bg-red-950/70 border-red-800 text-red-200"
      : "bg-emerald-950/70 border-emerald-800 text-emerald-200"
  }`;
  toast.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.add("hidden"), 4200);
}

function ensureConfirmModal() {
  let modal = document.getElementById("admin-delete-modal");
  if (modal) return modal;

  modal = document.createElement("div");
  modal.id = "admin-delete-modal";
  modal.className =
    "fixed inset-0 z-50 hidden items-center justify-center bg-black/75 p-4 backdrop-blur-xs";
  modal.innerHTML = `
    <div class="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-5 text-right shadow-2xl space-y-4">
      <h3 id="admin-delete-title" class="text-base font-bold text-zinc-100">تأكيد العملية</h3>
      <p id="admin-delete-message" class="text-sm text-zinc-300 leading-relaxed"></p>
      <div class="flex items-center justify-end gap-2 pt-1">
        <button type="button" id="admin-delete-cancel" class="px-4 py-2 rounded-xl bg-zinc-800 text-xs font-bold text-zinc-200 hover:bg-zinc-700 cursor-pointer">إلغاء</button>
        <button type="button" id="admin-delete-confirm" class="px-4 py-2 rounded-xl bg-red-700 text-xs font-bold text-white hover:bg-red-600 cursor-pointer">تأكيد</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const finish = (accepted) => {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
    const resolve = pendingConfirmResolver;
    pendingConfirmResolver = null;
    if (resolve) resolve(accepted);
  };

  modal.addEventListener("click", (e) => {
    if (e.target === modal) finish(false);
  });
  document
    .getElementById("admin-delete-cancel")
    ?.addEventListener("click", () => finish(false));
  document
    .getElementById("admin-delete-confirm")
    ?.addEventListener("click", () => finish(true));

  return modal;
}

function confirmActionModal({
  title = "تأكيد العملية",
  message = "",
  confirmText = "تأكيد",
} = {}) {
  const modal = ensureConfirmModal();
  const titleEl = document.getElementById("admin-delete-title");
  const msgEl = document.getElementById("admin-delete-message");
  const confirmBtn = document.getElementById("admin-delete-confirm");

  if (titleEl) titleEl.textContent = title;
  if (msgEl) msgEl.textContent = message;
  if (confirmBtn) confirmBtn.textContent = confirmText;

  modal.classList.remove("hidden");
  modal.classList.add("flex");

  return new Promise((resolve) => {
    pendingConfirmResolver = resolve;
  });
}

function confirmDeleteModal(message) {
  return confirmActionModal({
    title: "تأكيد الحذف",
    message,
    confirmText: "تأكيد الحذف",
  });
}

function setActiveTab(tabName) {
  document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
    btn.classList.toggle(
      "is-active",
      btn.getAttribute("data-admin-tab") === tabName,
    );
  });
  document.querySelectorAll(".admin-panel").forEach((panel) => {
    panel.classList.toggle("hidden", panel.id !== `tab-${tabName}`);
  });
}

function renderCategorySelect() {
  const select = document.getElementById("work-category");
  if (!select) return;
  select.innerHTML = categoriesCache
    .map(
      (c) =>
        `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name || c.id)}</option>`,
    )
    .join("");
}

function ensureWorksFilterBar() {
  const wrap = document.getElementById("works-list");
  if (!wrap || !wrap.parentElement) return null;

  let bar = document.getElementById("admin-works-filter-bar");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "admin-works-filter-bar";
    bar.className =
      "mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800/90 bg-zinc-950/70 p-3";
    bar.innerHTML = `
      <div id="admin-works-filter-tabs" class="flex flex-wrap items-center gap-2"></div>
      <span id="admin-works-filter-count" class="text-xs font-bold text-zinc-400"></span>
    `;
    wrap.parentElement.insertBefore(bar, wrap);
  }
  return bar;
}

function renderWorksFilterBar(filteredCount) {
  const bar = ensureWorksFilterBar();
  if (!bar) return;

  if (
    activeWorksFilterCategoryId !== "all" &&
    !categoriesCache.some((c) => c.id === activeWorksFilterCategoryId)
  ) {
    activeWorksFilterCategoryId = "all";
  }

  const tabsEl = document.getElementById("admin-works-filter-tabs");
  const countEl = document.getElementById("admin-works-filter-count");

  const activeCls = "bg-red-700 border-red-600 text-white shadow-sm";
  const idleCls =
    "bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-600";

  const allCount = worksCache.length;
  const allBtn = `<button type="button" data-admin-work-filter="all" class="px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
    activeWorksFilterCategoryId === "all" ? activeCls : idleCls
  }">الكل (${allCount})</button>`;

  const catBtns = categoriesCache
    .map((c) => {
      const cCount = worksCache.filter((w) => w.categoryId === c.id).length;
      const isActive = activeWorksFilterCategoryId === c.id;
      return `<button type="button" data-admin-work-filter="${escapeHtml(c.id)}" class="px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
        isActive ? activeCls : idleCls
      }">${escapeHtml(c.name || c.id)} (${cCount})</button>`;
    })
    .join("");

  if (tabsEl) tabsEl.innerHTML = allBtn + catBtns;
  if (countEl) {
    countEl.textContent = `المعروض: ${filteredCount} من ${allCount}`;
  }
}

function renderCategoriesList() {
  const wrap = document.getElementById("categories-list");
  if (!wrap) return;
  wrap.innerHTML = categoriesCache
    .map(
      (c) => `
      <div class="admin-card rounded-xl p-4 flex items-center justify-between gap-3">
        <div>
          <p class="font-bold text-zinc-100">${escapeHtml(c.name || "")}</p>
          <p class="text-xs text-zinc-400">ترتيب: ${escapeHtml(c.order ?? 1)}</p>
        </div>
        <div class="flex gap-2">
          <button type="button" data-edit-cat="${escapeHtml(c.id)}" class="px-3 py-1.5 rounded-lg bg-zinc-800 text-xs font-bold text-zinc-200 cursor-pointer">تعديل</button>
          <button type="button" data-del-cat="${escapeHtml(c.id)}" class="px-3 py-1.5 rounded-lg bg-red-950 text-xs font-bold text-red-300 cursor-pointer">حذف</button>
        </div>
      </div>`,
    )
    .join("");
}

function renderWorksList() {
  const wrap = document.getElementById("works-list");
  if (!wrap) return;

  const filteredWorks =
    activeWorksFilterCategoryId === "all"
      ? worksCache
      : worksCache.filter((w) => w.categoryId === activeWorksFilterCategoryId);

  renderWorksFilterBar(filteredWorks.length);

  if (!filteredWorks.length) {
    wrap.innerHTML = `<p class="col-span-full text-center text-sm text-zinc-400 py-8">${
      worksCache.length
        ? "لا توجد أعمال ضمن هذا القسم حالياً."
        : "لا توجد أعمال مضافة حالياً."
    }</p>`;
    return;
  }

  const catMap = new Map(categoriesCache.map((c) => [c.id, c.name]));
  wrap.innerHTML = filteredWorks
    .map((rawWork) => {
      const w = normalizeWorkDoc(rawWork);
      const count =
        Array.isArray(w.images) && w.images.length
          ? w.images.length
          : w.coverImage
            ? 1
            : 0;
      const safeCover =
        sanitizeHttpsUrl(w.coverImage) || sanitizeHttpsUrl(w.images?.[0]) || "";
      const catName = catMap.get(w.categoryId) || "غير مصنف";
      return `
      <div class="admin-card rounded-xl overflow-hidden flex flex-col">
        <img src="${escapeHtml(safeCover)}" alt="${escapeHtml(w.title || "")}" class="h-40 w-full object-cover bg-zinc-950" />
        <div class="p-4 flex-1 flex flex-col justify-between gap-3">
          <div>
            <p class="text-xs text-red-400 font-bold">${escapeHtml(catName)} · ${count} صور</p>
            <h3 class="font-bold text-zinc-100">${escapeHtml(w.title || "عمل بدون عنوان")}</h3>
            <p class="text-xs text-zinc-400 line-clamp-2 mt-1">${escapeHtml(w.description || "")}</p>
          </div>
          <div class="flex gap-2">
            <button type="button" data-edit-work="${escapeHtml(w.id)}" class="flex-1 py-1.5 rounded-lg bg-zinc-800 text-xs font-bold text-zinc-200 cursor-pointer">تعديل</button>
            <button type="button" data-del-work="${escapeHtml(w.id)}" class="px-3 py-1.5 rounded-lg bg-red-950 text-xs font-bold text-red-300 cursor-pointer">حذف</button>
          </div>
        </div>
      </div>`;
    })
    .join("");
}

function renderVisitsStats(stats) {
  const setVal = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(Number(value) || 0);
  };

  setVal("visits-week", stats?.weekVisits);
  setVal("visits-month", stats?.monthVisits);
  setVal("visits-year", stats?.yearVisits);
  setVal("visits-count", stats?.totalVisits);
}

async function refreshAnalyticsOnly() {
  try {
    const stats = await fetchVisitsStats();
    renderVisitsStats(stats);
  } catch (err) {
    console.warn("تعذر قراءة إحصاءات الزيارات:", err);
    renderVisitsStats({
      weekVisits: 0,
      monthVisits: 0,
      yearVisits: 0,
      totalVisits: 0,
    });
  }
}

async function refreshAllData() {
  const [shop, cats, works, stats] = await Promise.all([
    fetchShopInfo(),
    fetchCategoriesAdmin(),
    fetchWorksAdmin(),
    fetchVisitsStats().catch((err) => {
      console.warn("تعذر قراءة إحصاءات الزيارات:", err);
      return {
        weekVisits: 0,
        monthVisits: 0,
        yearVisits: 0,
        totalVisits: 0,
      };
    }),
  ]);
  categoriesCache = cats;
  worksCache = (works || []).map(normalizeWorkDoc);
  fillShopForm(shop);
  renderCategorySelect();
  renderCategoriesList();
  renderWorksList();
  renderVisitsStats(stats);
}

function resetWorkFormState() {
  document.getElementById("work-form")?.reset();
  document.getElementById("work-id").value = "";
  editingWorkCover = "";
  editingWorkImages = [];
  const coverPreview = document.getElementById("work-cover-preview");
  if (coverPreview) {
    coverPreview.src = "";
    coverPreview.classList.add("hidden");
  }
  const imagesPreview = document.getElementById("work-images-preview");
  if (imagesPreview) imagesPreview.innerHTML = "";
  document.getElementById("work-cancel")?.classList.add("hidden");
}

function bindWorkImagePreviews() {
  const coverInput = document.getElementById("work-cover-file");
  const coverPreview = document.getElementById("work-cover-preview");
  const imagesInput = document.getElementById("work-images-files");
  const imagesPreview = document.getElementById("work-images-preview");

  coverInput?.addEventListener("change", () => {
    const file = coverInput.files?.[0];
    if (!file || !coverPreview) return;
    coverPreview.src = URL.createObjectURL(file);
    coverPreview.classList.remove("hidden");
  });

  imagesInput?.addEventListener("change", () => {
    if (!imagesPreview) return;
    imagesPreview.innerHTML = "";
    Array.from(imagesInput.files || []).forEach((file) => {
      const img = document.createElement("img");
      img.src = URL.createObjectURL(file);
      img.alt = file.name;
      img.className =
        "h-20 w-28 object-cover rounded-lg border border-zinc-800";
      imagesPreview.appendChild(img);
    });
  });
}

function bindAdminEvents() {
  if (window.__adminAppEventsBound) return;
  window.__adminAppEventsBound = true;

  bindWorkImagePreviews();

  document
    .getElementById("login-form")
    ?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = document.getElementById("auth-error");
      errEl?.classList.add("hidden");
      try {
        const email = document.getElementById("login-email").value.trim();
        const pass = document.getElementById("login-password").value;
        await signInWithEmailAndPassword(auth, email, pass);
      } catch {
        if (errEl) {
          errEl.textContent =
            "تعذر تسجيل الدخول، تأكد من البريد الإلكتروني وكلمة المرور.";
          errEl.classList.remove("hidden");
        }
      }
    });

  document
    .getElementById("logout-btn")
    ?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const ok = await confirmActionModal({
        title: "تأكيد تسجيل الخروج",
        message: "هل أنت متأكد من تسجيل الخروج من لوحة الأدمن؟",
        confirmText: "تسجيل الخروج",
      });
      if (!ok) return;
      if (btn) btn.disabled = true;
      try {
        await signOut(auth);
      } catch (err) {
        console.error("خطأ تسجيل الخروج:", err);
        showToast(err?.message || "تعذر تسجيل الخروج، حاول مرة أخرى.", true);
      } finally {
        if (btn) btn.disabled = false;
      }
    });

  document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const tab = btn.getAttribute("data-admin-tab");
      setActiveTab(tab);
      if (tab === "analytics") {
        await refreshAnalyticsOnly();
      }
    });
  });

  document
    .getElementById("shop-form")
    ?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await saveShopFromForm();
        showToast("تم حفظ بيانات الورشة بنجاح.");
        forceScrollToTop(e.currentTarget);
      } catch (err) {
        console.error("خطأ حفظ بيانات الورشة:", err);
        showToast(
          err?.message || "فشل حفظ بيانات الورشة أو لا تملك الصلاحية.",
          true,
        );
      }
    });

  document
    .getElementById("category-form")
    ?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await saveCategoryAdmin({
          id: document.getElementById("category-id").value,
          name: document.getElementById("category-name").value,
          order: document.getElementById("category-order").value,
        });
        e.target.reset();
        document.getElementById("category-id").value = "";
        document.getElementById("category-cancel").classList.add("hidden");
        categoriesCache = await fetchCategoriesAdmin();
        renderCategorySelect();
        renderCategoriesList();
        renderWorksList();
        showToast("تم حفظ الصنف.");
      } catch (err) {
        console.error("خطأ حفظ الصنف:", err);
        showToast(err?.message || "فشل حفظ الصنف أو لا تملك الصلاحية.", true);
      }
    });

  document.getElementById("category-cancel")?.addEventListener("click", () => {
    document.getElementById("category-form").reset();
    document.getElementById("category-id").value = "";
    document.getElementById("category-cancel").classList.add("hidden");
  });

  document
    .getElementById("work-form")
    ?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = e.target.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      try {
        await saveWorkAdmin({
          id: document.getElementById("work-id").value,
          title: document.getElementById("work-title").value,
          categoryId: document.getElementById("work-category").value,
          coverFile:
            document.getElementById("work-cover-file").files?.[0] || null,
          imagesFiles: document.getElementById("work-images-files").files || [],
          existingCoverImage: editingWorkCover,
          existingImages: editingWorkImages,
          description: document.getElementById("work-description").value,
        });

        resetWorkFormState();
        const freshWorks = await fetchWorksAdmin();
        worksCache = (freshWorks || []).map(normalizeWorkDoc);
        renderWorksList();
        showToast("تم ضغط الصور ورفعها وحفظ العمل بنجاح.");
        forceScrollToTop(e.currentTarget);
      } catch (err) {
        console.error("خطأ حفظ العمل:", err);
        showToast(err?.message || "فشل حفظ العمل أو لا تملك الصلاحية.", true);
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

  document
    .getElementById("work-cancel")
    ?.addEventListener("click", resetWorkFormState);

  document.addEventListener("click", async (e) => {
    const filterBtn = e.target.closest("[data-admin-work-filter]");
    if (filterBtn) {
      activeWorksFilterCategoryId =
        filterBtn.getAttribute("data-admin-work-filter") || "all";
      renderWorksList();
      return;
    }

    const editCatId = e.target
      .closest("[data-edit-cat]")
      ?.getAttribute("data-edit-cat");
    if (editCatId) {
      const cat = categoriesCache.find((c) => c.id === editCatId);
      if (!cat) return;
      document.getElementById("category-id").value = cat.id;
      document.getElementById("category-name").value = cat.name || "";
      document.getElementById("category-order").value = cat.order ?? 1;
      document.getElementById("category-cancel").classList.remove("hidden");
      setActiveTab("categories");
      return;
    }

    const delCatBtn = e.target.closest("[data-del-cat]");
    const delCatId = delCatBtn?.getAttribute("data-del-cat");
    if (delCatId) {
      const ok = await confirmDeleteModal("هل أنت متأكد من حذف هذا الصنف؟");
      if (!ok) return;
      delCatBtn.disabled = true;
      try {
        await removeCategoryAdmin(delCatId);
        categoriesCache = await fetchCategoriesAdmin();
        renderCategorySelect();
        renderCategoriesList();
        renderWorksList();
        showToast("تم حذف الصنف.");
      } catch (err) {
        console.error("خطأ حذف الصنف:", err);
        showToast(err?.message || "فشل حذف الصنف أو لا تملك الصلاحية.", true);
      } finally {
        delCatBtn.disabled = false;
      }
      return;
    }

    const editWorkId = e.target
      .closest("[data-edit-work]")
      ?.getAttribute("data-edit-work");
    if (editWorkId) {
      const rawWork = worksCache.find((w) => w.id === editWorkId);
      if (!rawWork) return;
      const work = normalizeWorkDoc(rawWork);
      document.getElementById("work-id").value = work.id;
      document.getElementById("work-title").value = work.title || "";
      document.getElementById("work-category").value = work.categoryId || "";
      document.getElementById("work-description").value =
        work.description || "";
      editingWorkCover = work.coverImage || "";
      editingWorkImages = Array.isArray(work.images) ? work.images : [];

      const coverPreview = document.getElementById("work-cover-preview");
      const safeCover = sanitizeHttpsUrl(editingWorkCover);
      if (coverPreview && safeCover) {
        coverPreview.src = safeCover;
        coverPreview.classList.remove("hidden");
      }

      document.getElementById("work-cancel").classList.remove("hidden");
      setActiveTab("works");
      forceScrollToTop(document.getElementById("work-form"));
      return;
    }

    const delWorkBtn = e.target.closest("[data-del-work]");
    const delWorkId = delWorkBtn?.getAttribute("data-del-work");
    if (delWorkId) {
      const ok = await confirmDeleteModal("هل أنت متأكد من حذف هذا العمل؟");
      if (!ok) return;
      delWorkBtn.disabled = true;
      try {
        await removeWorkAdmin(delWorkId);
        const freshWorks = await fetchWorksAdmin();
        worksCache = (freshWorks || []).map(normalizeWorkDoc);
        renderWorksList();
        showToast("تم حذف العمل.");
      } catch (err) {
        console.error("خطأ حذف العمل:", err);
        showToast(err?.message || "فشل حذف العمل أو لا تملك الصلاحية.", true);
      } finally {
        delWorkBtn.disabled = false;
      }
    }
  });
}

bindAdminEvents();

onAuthStateChanged(auth, async (user) => {
  const authScreen = document.getElementById("auth-screen");
  const shell = document.getElementById("admin-shell");
  const badge = document.getElementById("admin-email-badge");

  if (!user) {
    authScreen?.classList.remove("hidden");
    shell?.classList.add("hidden");
    return;
  }

  authScreen?.classList.add("hidden");
  shell?.classList.remove("hidden");
  if (badge) badge.textContent = user.email || "";

  try {
    await refreshAllData();
  } catch (err) {
    console.error("خطأ تحميل بيانات الأدمن:", err);
    showToast("تعذر تحميل بيانات الأدمن، تحقق من الاتصال أو الصلاحيات.", true);
  }
});

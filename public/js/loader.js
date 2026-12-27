/**
 * الملف: loader.js
 * المسار: public/js/loader.js
 * النوع: تعديل ملف موجود
 * المهمة: تحميل أقسام الواجهة العامة (partials) ثم إطلاق حدث partials:loaded.
 */

const PARTIALS = [
  { id: "partial-intro", file: "./partials/intro.html" },
  { id: "partial-header", file: "./partials/header.html" },
  { id: "partial-hero", file: "./partials/hero.html" },
  { id: "partial-categories", file: "./partials/categories.html" },
  { id: "partial-works", file: "./partials/works.html" },
  { id: "partial-about", file: "./partials/about.html" },
  { id: "partial-contact", file: "./partials/contact.html" },
  { id: "partial-footer", file: "./partials/footer.html" },
  { id: "partial-modal", file: "./partials/modal.html" },
];

// تحميل قسم واحد بأمان دون كسر بقية الصفحة إذا كان العنصر غير موجود
async function loadPartial({ id, file }) {
  const container = document.getElementById(id);
  if (!container) return;

  try {
    const res = await fetch(file);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${file}`);
    container.innerHTML = await res.text();
  } catch (err) {
    console.warn(`تعذر تحميل القسم ${file}:`, err);
  }
}

async function initPartials() {
  await Promise.all(PARTIALS.map(loadPartial));

  // إشعار ملف الواجهة العامة بأن جميع الأقسام أصبحت جاهزة للربط
  window.dispatchEvent(new CustomEvent("partials:loaded"));
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initPartials);
} else {
  initPartials();
}

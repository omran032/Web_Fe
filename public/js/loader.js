/**
- الملف: loader.js
- المسار: public/js/loader.js
- النوع: تعديل ملف موجود
- المهمة: تحميل أقسام الواجهة العامة (partials) من داخل public ثم إطلاق حدث partials:loaded.
 */

const PARTIALS = [
  { id: "partial-intro", file: "./public/partials/intro.html" },
  { id: "partial-header", file: "./public/partials/header.html" },
  { id: "partial-hero", file: "./public/partials/hero.html" },
  { id: "partial-categories", file: "./public/partials/categories.html" },
  { id: "partial-works", file: "./public/partials/works.html" },
  { id: "partial-about", file: "./public/partials/about.html" },
  { id: "partial-contact", file: "./public/partials/contact.html" },
  { id: "partial-footer", file: "./public/partials/footer.html" },
  { id: "partial-modal", file: "./public/partials/modal.html" },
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

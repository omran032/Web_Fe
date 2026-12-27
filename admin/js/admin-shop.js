// وظيفة الملف: قراءة وحفظ بيانات الورشة ونصوص الهيدر في Firestore (shopInfo/main).

import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db } from "./firebase-admin.js";

const SHOP_DOC_REF = doc(db, "shopInfo", "main");

function sanitizeHttpsUrl(rawUrl) {
  const trimmed = String(rawUrl ?? "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.href : "";
  } catch {
    return "";
  }
}

export async function fetchShopInfo() {
  const snap = await getDoc(SHOP_DOC_REF);
  return snap.exists() ? snap.data() : {};
}

export function fillShopForm(data = {}) {
  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val ?? "";
  };

  setVal("shop-name", data.name || "");
  setVal("shop-phone", data.phone || "");
  setVal("shop-whatsapp", data.whatsapp || "");
  setVal("shop-address", data.location?.address || data.address || "");
  setVal(
    "shop-hours",
    data.workingHours?.days ||
      data.workingHours?.hours ||
      (typeof data.workingHours === "string" ? data.workingHours : ""),
  );
  setVal("shop-map-url", data.location?.mapLink || data.mapUrl || "");
  setVal("shop-about", data.about || "");

  setVal("header-subtitle", data.headerSubtitle || "");
  setVal("hero-badge", data.heroBadge || "");
  setVal("hero-title-start", data.heroTitleStart || "");
  setVal("hero-title-highlight", data.heroTitleHighlight || "");
  setVal("hero-title-end", data.heroTitleEnd || "");
  setVal("hero-desc", data.heroDesc || "");
}

export async function saveShopFromForm() {
  const rawMapUrl = document.getElementById("shop-map-url")?.value.trim() || "";
  const safeMapUrl = sanitizeHttpsUrl(rawMapUrl);

  if (rawMapUrl && !safeMapUrl) {
    throw new Error("رابط الخريطة يجب أن يبدأ بـ https://");
  }

  const address = document.getElementById("shop-address")?.value.trim() || "";
  const hoursText = document.getElementById("shop-hours")?.value.trim() || "";

  const payload = {
    name: document.getElementById("shop-name")?.value.trim() || "",
    phone: document.getElementById("shop-phone")?.value.trim() || "",
    whatsapp: document.getElementById("shop-whatsapp")?.value.trim() || "",
    about: document.getElementById("shop-about")?.value.trim() || "",

    // بنية متوافقة مع public-ui.js
    location: {
      address,
      mapLink: safeMapUrl,
      mapEmbedUrl: safeMapUrl,
    },
    workingHours: {
      days: hoursText,
      hours: "",
    },

    // حقول تعديل الهيدر والقسم الرئيسي
    headerSubtitle:
      document.getElementById("header-subtitle")?.value.trim() || "",
    heroBadge: document.getElementById("hero-badge")?.value.trim() || "",
    heroTitleStart:
      document.getElementById("hero-title-start")?.value.trim() || "",
    heroTitleHighlight:
      document.getElementById("hero-title-highlight")?.value.trim() || "",
    heroTitleEnd: document.getElementById("hero-title-end")?.value.trim() || "",
    heroDesc: document.getElementById("hero-desc")?.value.trim() || "",

    updatedAt: serverTimestamp(),
  };

  await setDoc(SHOP_DOC_REF, payload, { merge: true });
  return payload;
}

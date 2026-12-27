// وظيفة الملف: جلب بيانات المتجر من Firestore وتمريرها للواجهة وتسجيل الزيارات في analytics/summary.

import { db } from "./firebase-config.js";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  query,
  orderBy,
  increment,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// جلب معلومات الورشة من المستند الثابت shopInfo/main
export async function loadShopInfo() {
  const snap = await getDoc(doc(db, "shopInfo", "main"));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

// جلب الأصناف حسب حقل order (إذا غيرت اسمه في Firestore عدله هون)
export async function loadCategories() {
  const q = query(collection(db, "categories"), orderBy("order", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// جلب الأعمال حسب حقل order
export async function loadWorks() {
  const q = query(collection(db, "works"), orderBy("order", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// تسجيل زيارة واحدة يومياً في analytics/summary لتتوافق مع لوحة الأدمن
function formatLocalDayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// تسجيل زيارة واحدة يومياً في analytics/summary وdays/{day}
export async function recordVisitOnce() {
  const today = formatLocalDayKey();
  const key = `visit_recorded_${today}`;

  if (sessionStorage.getItem(key)) return;

  const ref = doc(db, "analytics", "summary");
  await setDoc(
    ref,
    {
      totalVisits: increment(1),
      lastPath: window.location.pathname || "/",
      lastDevice: /Mobi|Android/i.test(navigator.userAgent)
        ? "mobile"
        : "desktop",
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  try {
    const dayRef = doc(db, "analytics", "summary", "days", today);
    await setDoc(
      dayRef,
      {
        day: today,
        count: increment(1),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (err) {
    console.warn("تعذر تحديث سجل اليوم:", err);
  }

  sessionStorage.setItem(key, "1");
}

// وظيفة الملف: قراءة إحصاءات الزيارات (الأسبوع، الشهر، السنة، الإجمالية) من Firestore.

import {
  doc,
  getDoc,
  collection,
  getDocs,
  query,
  where,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db } from "./firebase-admin.js";

const SUMMARY_REF = doc(db, "analytics", "summary");

function formatDayKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function fetchVisitsStats() {
  const now = new Date();
  const yearStartKey = `${now.getFullYear()}-01-01`;
  const monthStartKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;

  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - 6);
  const weekStartKey = formatDayKey(weekStart);

  const [summarySnap, yearDaysSnap] = await Promise.all([
    getDoc(SUMMARY_REF),
    getDocs(
      query(
        collection(db, "analytics", "summary", "days"),
        where("day", ">=", yearStartKey),
      ),
    ).catch(() => null),
  ]);

  const summaryData = summarySnap.exists() ? summarySnap.data() || {} : {};
  const totalVisits = Number(summaryData.totalVisits) || 0;

  let weekVisits = 0;
  let monthVisits = 0;
  let yearVisits = 0;

  if (yearDaysSnap && !yearDaysSnap.empty) {
    yearDaysSnap.forEach((d) => {
      const row = d.data() || {};
      const dayKey = String(row.day || d.id || "");
      const count = Number(row.count) || 0;

      if (dayKey >= yearStartKey) yearVisits += count;
      if (dayKey >= monthStartKey) monthVisits += count;
      if (dayKey >= weekStartKey) weekVisits += count;
    });
  }

  return {
    weekVisits,
    monthVisits,
    yearVisits,
    totalVisits,
  };
}

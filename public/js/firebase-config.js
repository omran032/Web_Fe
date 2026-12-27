/**
 * ملف إعدادات Firebase الرئيسي.
 * يربط المشروع بقاعدة البيانات Firestore ونظام تسجيل الدخول Auth.
 */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"; // ضروري لقراءة وكتابة البيانات
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// مفاتيح الربط الخاصة بمشروعك (لا تغيرها إلا إذا غيرت المشروع)
export const firebaseConfig = {
  apiKey: "AIzaSyAhIQpsP0SBPYVJOVdcqUF3gPFQi2SdLlA",
  authDomain: "store-fe-28d10.firebaseapp.com",
  projectId: "store-fe-28d10",
  storageBucket: "store-fe-28d10.firebasestorage.app",
  messagingSenderId: "170915160209",
  appId: "1:170915160209:web:c56815976ba1d978da1f30",
  measurementId: "G-X6YLL974FP",
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app); // نستخدمها في catalog.js وصفحة الأدمن
export const auth = getAuth(app); // نستخدمها لتسجيل دخول الأدمن

// وظيفة الملف: تهيئة Firebase للأدمن (Auth + Firestore + Storage).

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyAhIQpsP0SBPYVJOVdcqUF3gPFQi2SdLlA",
  authDomain: "store-fe-28d10.firebaseapp.com",
  projectId: "store-fe-28d10",
  storageBucket: "store-fe-28d10.firebasestorage.app",
  messagingSenderId: "170915160209",
  appId: "1:170915160209:web:c56815976ba1d978da1f30",
  measurementId: "G-X6YLL974FP",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

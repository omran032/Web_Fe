// وظيفة الملف: إدارة الأصناف والأعمال في لوحة الأدمن مع ضغط الصور ورفعها إلى Cloudinary.

import {
  collection,
  doc,
  getDocs,
  setDoc,
  addDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db } from "./firebase-admin.js";

const CLOUDINARY_CLOUD_NAME = "wyfwqhcv";
const CLOUDINARY_UPLOAD_PRESET = "ky7bzcy7";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_ORIGINAL_BYTES = 15 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function fetchCategoriesAdmin() {
  const q = query(collection(db, "categories"), orderBy("order", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function saveCategoryAdmin({ id, name, order }) {
  const payload = {
    name: String(name || "").trim(),
    order: Number(order) || 1,
    updatedAt: serverTimestamp(),
  };

  if (id) {
    await setDoc(doc(db, "categories", id), payload, { merge: true });
    return id;
  }

  const created = await addDoc(collection(db, "categories"), {
    ...payload,
    createdAt: serverTimestamp(),
  });
  return created.id;
}

export async function removeCategoryAdmin(id) {
  await deleteDoc(doc(db, "categories", id));
}

export async function fetchWorksAdmin() {
  const q = query(collection(db, "works"), orderBy("order", "asc"));
  const snap = await getDocs(q).catch(() => getDocs(collection(db, "works")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

function validateImageFile(file) {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error("يُسمح بصور JPG أو PNG أو WebP فقط.");
  }
  if (file.size > MAX_ORIGINAL_BYTES) {
    throw new Error("حجم الصورة كبير جداً.");
  }
}

async function compressImageFile(file) {
  validateImageFile(file);
  const compressor = window.imageCompression;
  if (typeof compressor !== "function") {
    return file;
  }

  const compressed = await compressor(file, {
    maxSizeMB: 0.7,
    maxWidthOrHeight: 1600,
    useWebWorker: true,
    fileType: file.type,
  });

  if (compressed.size > MAX_UPLOAD_BYTES) {
    throw new Error("تعذر ضغط الصورة إلى أقل من 5 ميجابايت.");
  }
  return compressed;
}

export async function uploadWorkImageFile(file, folderKey = "draft") {
  const finalFile = await compressImageFile(file);
  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

  const formData = new FormData();
  formData.append("file", finalFile);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  formData.append("folder", `works/${folderKey}`);

  const res = await fetch(endpoint, {
    method: "POST",
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) {
    throw new Error(data?.error?.message || "فشل رفع الصورة إلى Cloudinary.");
  }

  return data.secure_url;
}

export async function saveWorkAdmin(payload) {
  const folderKey = payload.id || `work-${Date.now()}`;

  let coverImage =
    typeof payload.existingCoverImage === "string"
      ? payload.existingCoverImage.trim()
      : "";
  if (payload.coverFile) {
    coverImage = await uploadWorkImageFile(payload.coverFile, folderKey);
  }

  const galleryFiles = Array.from(payload.imagesFiles || []);
  const uploadedGallery = [];
  for (const file of galleryFiles) {
    const url = await uploadWorkImageFile(file, folderKey);
    uploadedGallery.push(url);
  }

  const safeExistingImages = Array.isArray(payload.existingImages)
    ? payload.existingImages.filter((u) => typeof u === "string" && u.trim())
    : [];

  const images =
    uploadedGallery.length > 0 ? uploadedGallery : safeExistingImages;

  if (!coverImage && images.length > 0) {
    coverImage = images[0];
  }

  const docData = {
    title: String(payload.title || "").trim(),
    categoryId: String(payload.categoryId || "").trim(),
    coverImage,
    images,
    description: String(payload.description || "").trim(),
    updatedAt: serverTimestamp(),
  };

  if (payload.id) {
    await setDoc(doc(db, "works", payload.id), docData, { merge: true });
    return payload.id;
  }

  const created = await addDoc(collection(db, "works"), {
    ...docData,
    order: Number(payload.order) || Date.now(),
    createdAt: serverTimestamp(),
  });
  return created.id;
}

export async function removeWorkAdmin(id) {
  await deleteDoc(doc(db, "works", id));
}

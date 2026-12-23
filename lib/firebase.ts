// Import the functions you need from the SDKs you need
// @ts-ignore
import { initializeApp, getApps, getApp } from "firebase/app";
// @ts-ignore
import { getAuth } from "firebase/auth";
// @ts-ignore
import { getFirestore } from "firebase/firestore";
// @ts-ignore
import { getStorage } from "firebase/storage";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyAx7dLQjwoa5zcMk1NyaKgdSOXmwsPnXxE",
  authDomain: "bengaladminx.firebaseapp.com",
  projectId: "bengaladminx",
  storageBucket: "bengaladminx.firebasestorage.app",
  messagingSenderId: "296252661791",
  appId: "1:296252661791:web:c8d59d0cd89f7ae7eb352a",
  measurementId: "G-83KE5397TB"
};

// Initialize Firebase (safely preventing duplicate initialization)
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Safe Analytics support in browser
export const getAnalyticsInstance = async () => {
  if (typeof window !== "undefined") {
    try {
      // Dynamic import to prevent SSR/Turbopack module resolution errors
      // @ts-ignore
      const { getAnalytics, isSupported } = await import("firebase/analytics");
      const supported = await isSupported();
      if (supported) {
        return getAnalytics(app);
      }
    } catch (err) {
      console.warn("Firebase Analytics not supported or blocked:", err);
    }
  }
  return null;
};

export const analytics = typeof window !== "undefined" ? getAnalyticsInstance() : null;

export default app;

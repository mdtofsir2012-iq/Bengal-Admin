"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
// @ts-ignore
import { signInWithPopup, GoogleAuthProvider } from "firebase/auth";
// @ts-ignore
import { doc, getDoc, setDoc, serverTimestamp, collection, query, where, getDocs } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useRouter } from "next/navigation";

interface SignInModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SignInModal({ isOpen, onClose }: SignInModalProps) {
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setShow(true);
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
      const timer = setTimeout(() => setAnimateIn(true), 20);
      return () => clearTimeout(timer);
    } else {
      setAnimateIn(false);
      const timer = setTimeout(() => {
        setShow(false);
        document.body.style.overflow = "";
        document.documentElement.style.overflow = "";
        setError(null);
      }, 300); // match transition duration
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: "select_account",
      });
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      // Check if user already exists in Firestore by UID
      const q = query(collection(db, "users"), where("uid", "==", user.uid));
      const querySnapshot = await getDocs(q);

      let userRef: any;
      let existingData: any = null;
      let username = "";
      let userDataToSave: any;

      if (!querySnapshot.empty) {
        // Existing user found by UID: keep existing data intact without overwriting user changes. Only update lastLogin and fill in missing fields if any.
        const existingDoc = querySnapshot.docs[0];
        userRef = existingDoc.ref;
        existingData = existingDoc.data();
        username = existingData.username || existingDoc.id;

        userDataToSave = {
          ...existingData,
          uid: user.uid,
          username: existingData.username || username,
          name: existingData.name || user.displayName || "",
          email: existingData.email || user.email || "",
          photoURL: existingData.photoURL || user.photoURL || "",
          createdAt: existingData.createdAt || serverTimestamp(),
          isBanned: existingData.isBanned !== undefined ? existingData.isBanned : false,
          isSuspended: existingData.isSuspended !== undefined ? existingData.isSuspended : false,
          lastLogin: serverTimestamp(),
        };
      } else {
        // New user: extract username strictly from user's name
        const rawName = user.displayName || user.email?.split("@")[0] || "user";
        const baseUsername = rawName.toLowerCase().replace(/[^a-z0-9]/g, "") || "user";

        username = baseUsername;
        userRef = doc(db, "users", username);
        let userSnap = await getDoc(userRef);

        let attempts = 1;
        while (userSnap.exists() && userSnap.data().uid !== user.uid) {
          username = `${baseUsername}${attempts}`;
          userRef = doc(db, "users", username);
          userSnap = await getDoc(userRef);
          attempts++;
        }

        userDataToSave = {
          uid: user.uid,
          username: username,
          name: user.displayName || "User",
          email: user.email || "",
          photoURL: user.photoURL || "",
          lastLogin: serverTimestamp(),
          createdAt: serverTimestamp(),
          isBanned: false,
          isSuspended: false,
        };
      }

      // Save / update user data at /users/[username]/ preserving customized profile data
      await setDoc(userRef, userDataToSave, { merge: true });

      setLoading(false);
      onClose();
      router.push("/dashboard");
    } catch (err: any) {
      console.error("Google Sign-In Popup Error:", err);
      let msg = err.message || "Failed to sign in with Google.";
      if (err.code === "auth/operation-not-allowed") {
        msg = "Google Sign-In is NOT enabled in Firebase Console -> Authentication -> Sign-in method. Please enable it first!";
      } else if (err.code === "auth/popup-closed-by-user") {
        msg = "Sign-in popup was closed before completing.";
      } else if (err.code === "auth/unauthorized-domain") {
        msg = "This domain is not authorized in Firebase Console.";
      }
      setError(msg);
      setLoading(false);
    }
  };

  if (!show) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center p-0 bg-black/80 backdrop-blur-md transition-opacity duration-300 ease-in-out ${
        animateIn ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}
      onClick={onClose}
    >
      <div
        className={`relative w-full max-w-lg bg-zinc-900 border-t border-zinc-800 rounded-t-3xl p-8 shadow-2xl space-y-6 text-white transform transition-transform duration-300 ease-out ${
          animateIn ? "translate-y-0" : "translate-y-full"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 px-3 py-1.5 rounded-md text-[#E0E0E0] hover:text-[#FFFFFF] transition-colors hover:bg-zinc-800 flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5 text-[#E0E0E0] hover:text-[#FFFFFF]" />
        </button>

        <div className="text-center space-y-2 pt-2">
          <h2 className="text-2xl font-bold tracking-tight text-white">Sign In to Bengal Admin</h2>
          <p className="text-sm text-zinc-400">
            Access your dashboard and system features securely with Google.
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/25 text-red-300 text-xs p-4 rounded-md text-left">
            <p>{error}</p>
          </div>
        )}

        <div className="pt-2">
          <button
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 px-3 py-1.5 rounded-md bg-white text-zinc-900 font-medium hover:bg-zinc-100 transition-colors shadow-md disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <div className="flex items-center justify-center gap-3">
                <div className="w-5 h-5 flex items-center justify-center">
                  <svg className="animate-spin h-5 w-5 text-zinc-900" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                </div>
                <span>Signing in...</span>
              </div>
            ) : (
              <>
                <div className="w-5 h-5 flex items-center justify-center">
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.19v3.15C3.17 21.3 7.23 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.19C.43 8.1 0 9.99 0 12s.43 3.9 1.19 5.42l4.09-3.15z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.23 0 3.17 2.7 1.19 6.58l4.09 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                    />
                  </svg>
                </div>
                <span>Continue with Google</span>
              </>
            )}
          </button>
        </div>

        <p className="text-center text-xs text-zinc-500 pb-4">
          By signing in, you agree to our Terms of Service and Privacy Policy.
        </p>
      </div>
    </div>
  );
}

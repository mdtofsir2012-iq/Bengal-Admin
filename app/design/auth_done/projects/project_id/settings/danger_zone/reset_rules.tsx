"use client";

import React, { useState, useEffect } from "react";
import { ShieldAlert, Trash2, X } from "lucide-react";
import { useParams } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  collection,
  query,
  where,
  getDocs,
} from "firebase/firestore";

const DEFAULT_SECURITY_RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}`;

const normalizeRules = (str: string) => {
  if (!str) return "";
  return str.replace(/\r\n/g, "\n").replace(/\s+/g, " ").trim();
};

interface ResetRulesSectionProps {
  initialUsername?: string;
  initialTargetDocId?: string;
  initialSecurityRules?: string;
}

export default function ResetRulesSection({
  initialUsername = "user",
  initialTargetDocId = "",
  initialSecurityRules = "",
}: ResetRulesSectionProps) {
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "";

  const [username, setUsername] = useState<string>(initialUsername);
  const [targetDocId, setTargetDocId] = useState<string>(initialTargetDocId || rawProjectId);

  const userNorm = normalizeRules(initialSecurityRules);
  const defaultNorm = normalizeRules(DEFAULT_SECURITY_RULES);
  const initialIsDefault = !initialSecurityRules || userNorm === defaultNorm;

  const [isAlreadyDefault, setIsAlreadyDefault] = useState<boolean>(initialIsDefault);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [isResetting, setIsResetting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!rawProjectId) return;

    let unsubProjDoc: (() => void) | null = null;

    const setupListener = async (currentUser: any) => {
      if (!currentUser) return;

      try {
        let uName = currentUser.email?.split("@")[0] || "user";
        const q = query(collection(db, "users"), where("uid", "==", currentUser.uid));
        const userSnap = await getDocs(q);
        if (!userSnap.empty) {
          const userData = userSnap.docs[0].data();
          if (userData.username) uName = userData.username;
        }
        setUsername(uName);

        let tDocId = rawProjectId;
        const projectRef = doc(db, "users", uName, "projects", rawProjectId);
        const snap = await getDoc(projectRef);
        if (!snap.exists()) {
          const qProj = query(
            collection(db, "users", uName, "projects"),
            where("projectId", "==", rawProjectId)
          );
          const qSnap = await getDocs(qProj);
          if (!qSnap.empty) {
            tDocId = qSnap.docs[0].id;
          }
        }
        setTargetDocId(tDocId);

        const actualProjRef = doc(db, "users", uName, "projects", tDocId);

        if (unsubProjDoc) unsubProjDoc();

        unsubProjDoc = onSnapshot(
          actualProjRef,
          (projSnap) => {
            if (projSnap.exists()) {
              const data = projSnap.data();
              const rules = data.securityRules || "";

              const userNorm = normalizeRules(rules);
              const defaultNorm = normalizeRules(DEFAULT_SECURITY_RULES);

              if (!rules || userNorm === defaultNorm) {
                setIsAlreadyDefault(true);
              } else {
                setIsAlreadyDefault(false);
              }
            }
          },
          (err) => {
            console.error("Error watching security rules:", err);
          }
        );
      } catch (err) {
        console.error("Error setting up project context for reset rules:", err);
      }
    };

    if (auth.currentUser) {
      setupListener(auth.currentUser);
    }

    const unsubscribeAuth = auth.onAuthStateChanged((currentUser) => {
      if (currentUser) {
        setupListener(currentUser);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubProjDoc) unsubProjDoc();
    };
  }, [rawProjectId]);

  const openModal = () => {
    if (isResetting || isAlreadyDefault) return;
    setIsModalOpen(true);
    setConfirmText("");
    setErrorMsg("");
    setTimeout(() => setAnimateIn(true), 20);
  };

  const closeModal = () => {
    if (isResetting) return;
    setAnimateIn(false);
    setTimeout(() => {
      setIsModalOpen(false);
      setErrorMsg("");
      setConfirmText("");
    }, 250);
  };

  const isMatch =
    confirmText.trim().toLowerCase() === "reset" ||
    confirmText.trim() === rawProjectId.trim();

  const handleResetRules = async () => {
    if (!isMatch) {
      setErrorMsg(`Type "reset" or "${rawProjectId}" to confirm.`);
      return;
    }

    setIsResetting(true);
    setErrorMsg("");

    try {
      const currentUser = auth.currentUser;
      let uName = username;
      if (currentUser) {
        const q = query(collection(db, "users"), where("uid", "==", currentUser.uid));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const ud = snap.docs[0].data();
          if (ud.username) uName = ud.username;
        }
      }

      let tDocId = targetDocId;
      const directRef = doc(db, "users", uName, "projects", rawProjectId);
      const directSnap = await getDoc(directRef);
      if (!directSnap.exists()) {
        const qProj = query(
          collection(db, "users", uName, "projects"),
          where("projectId", "==", rawProjectId)
        );
        const qSnap = await getDocs(qProj);
        if (!qSnap.empty) {
          tDocId = qSnap.docs[0].id;
        }
      }

      const projectRef = doc(db, "users", uName, "projects", tDocId);
      await setDoc(
        projectRef,
        {
          securityRules: DEFAULT_SECURITY_RULES,
        },
        { merge: true }
      );

      // Brief delay to allow user to see loading feedback
      await new Promise((res) => setTimeout(res, 600));

      setIsResetting(false);
      setAnimateIn(false);
      setTimeout(() => {
        setIsModalOpen(false);
        setConfirmText("");
      }, 250);
    } catch (err: any) {
      console.error("Failed to reset security rules:", err);
      setIsResetting(false);
      setErrorMsg(err?.message || "Failed to reset security rules.");
    }
  };

  return (
    <div className="space-y-4">
      {/* Reset Security Rules Card */}
      <div className="bg-zinc-900/60 border border-zinc-800 hover:border-red-900/40 rounded-md p-6 space-y-4 shadow-xl transition-colors">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-white">Reset Security Rules</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Reset all custom Firestore Security Rules for{" "}
              <span className="font-mono text-red-400 font-semibold">{rawProjectId}</span>{" "}
              back to default authentication-restricted rules.
            </p>
          </div>

          <button
            type="button"
            onClick={openModal}
            disabled={isResetting || isAlreadyDefault}
            className={`px-4 py-2 rounded-md text-xs font-semibold shrink-0 flex items-center gap-2 border transition-colors ${
              isAlreadyDefault
                ? "bg-zinc-800 text-zinc-500 border-zinc-800 cursor-not-allowed select-none"
                : "bg-red-600 hover:bg-red-700 text-white border-transparent cursor-pointer shadow-sm"
            }`}
          >
            <ShieldAlert className="w-4 h-4 text-current" />
            <span>{isAlreadyDefault ? "Already Default" : "Reset"}</span>
          </button>
        </div>
      </div>

      {/* Confirmation Modal */}
      {isModalOpen && (
        <div
          className={`fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md transition-opacity duration-300 ease-in-out pointer-events-auto ${
            animateIn ? "opacity-100" : "opacity-0"
          }`}
          onClick={() => {
            if (!isResetting) closeModal();
          }}
        >
          <div
            className={`relative w-[92%] max-w-md sm:max-w-2xl md:max-w-3xl bg-zinc-900 border border-zinc-700/80 rounded-xl p-5 sm:p-6 shadow-2xl shadow-black/95 flex flex-col justify-between text-white transform transition-transform duration-300 ease-out max-h-[85vh] overflow-y-auto ${
              animateIn ? "scale-100 translate-y-0" : "scale-95 translate-y-4"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                if (!isResetting) closeModal();
              }}
              disabled={isResetting}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white transition-colors p-1 rounded-md hover:bg-zinc-800 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:pointer-events-none"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex flex-col text-left space-y-4 pt-1">
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-white">
                  Reset security rules for{" "}
                  <span className="font-mono text-red-400">{rawProjectId}</span>?
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  This action <strong className="text-red-400 font-semibold">will overwrite your current security configuration</strong>. Once reset:
                </p>
              </div>

              <div className="bg-red-950/20 border border-red-900/40 rounded-lg p-3.5 space-y-2 text-xs text-zinc-300">
                <ul className="space-y-2 list-disc list-inside text-zinc-300 text-xs leading-relaxed">
                  <li>
                    All custom access permissions, user roles, and collection overrides will be <strong className="text-red-400 font-semibold">permanently replaced</strong> with default rules.
                  </li>
                  <li>
                    Default security rules enforce authentication checks (<span className="font-mono text-white bg-zinc-950 px-1 py-0.5 rounded">allow read, write: if request.auth != null</span>).
                  </li>
                  <li>
                    Your Web SDK configurations and master rules editor will immediately reflect the <strong className="text-white font-semibold">default template</strong>.
                  </li>
                </ul>
              </div>

              {/* Confirmation Input Box */}
              <div className="w-full bg-zinc-950/80 border border-zinc-800 rounded-lg p-4 space-y-3 text-left">
                <label className="text-xs font-semibold text-zinc-300 block">
                  To confirm, type <span className="text-red-400 select-all font-mono font-bold">reset</span> or <span className="text-red-400 select-all font-mono font-bold">{rawProjectId}</span> below:
                </label>
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => {
                    setConfirmText(e.target.value);
                    setErrorMsg("");
                  }}
                  placeholder="reset"
                  disabled={isResetting}
                  className="w-full bg-zinc-900 border border-zinc-700 text-white text-sm rounded-md px-3 py-2 outline-none focus:border-red-500 transition-colors font-mono disabled:opacity-50"
                />
              </div>

              {errorMsg && (
                <p className="text-xs text-red-400 bg-red-400/10 py-1.5 px-3 rounded-md w-full text-left font-medium">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center gap-3 w-full pt-4">
                <button
                  type="button"
                  onClick={() => {
                    if (!isResetting) closeModal();
                  }}
                  disabled={isResetting}
                  className="flex-1 py-2.5 rounded-md text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:pointer-events-none"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleResetRules}
                  disabled={isResetting || !isMatch}
                  className={`flex-1 py-2.5 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-sm ${
                    isResetting || !isMatch
                      ? "bg-red-900/50 text-red-300/50 cursor-not-allowed pointer-events-none opacity-60"
                      : "bg-red-600 hover:bg-red-700 text-white cursor-pointer shadow-red-900/20"
                  }`}
                >
                  {isResetting ? (
                    <>
                      <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Resetting...</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

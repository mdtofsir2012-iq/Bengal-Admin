"use client";

import React, { useEffect, useState } from "react";
import { X, UserX, UserCheck, AlertCircle } from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { resolveUserPathReference, UserDataRow, getAvatarUrl, formatFirestoreError } from "@/lib/controllers/users/fetchUserData";
import { isVideoUrl } from "@/lib/controllers/users";
import { checkUserSuspendCapability, STANDARD_SUSPEND_FIELDS } from "@/lib/controllers/users/suspendFeatureChecker";

interface SuspendUnsuspendModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserDataRow | null;
  userPath: string;
  onUpdated: (updatedUser: UserDataRow) => void;
  userDb?: any;
  currentUsername?: string;
  rawProjectId?: string;
  onViewPhoto?: (url: string, user?: any) => void;
}

export default function SuspendUnsuspendModal({
  isOpen,
  onClose,
  user,
  userPath,
  onUpdated,
  userDb,
  currentUsername,
  rawProjectId,
  onViewPhoto,
}: SuspendUnsuspendModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checkingDb, setCheckingDb] = useState(true);
  const [hasSuspendField, setHasSuspendField] = useState(true);
  const [detectedSuspendField, setDetectedSuspendField] = useState<string>("isSuspended");
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;
    if (isOpen && user) {
      setShow(true);
      setError("");
      setCheckingDb(true);

      const verifyDatabaseDoc = async () => {
        try {
          let rawData: Record<string, any> = { ...user };
          let verifiedFromLiveDb = false;

          // 1. Try userDb first
          if (userDb) {
            try {
              const pathRef = resolveUserPathReference(userPath, userDb);
              const docRef = pathRef.type === "collection" ? doc(pathRef.ref, user.id) : doc(userDb, userPath, user.id);
              const docSnap = await getDoc(docRef);
              if (docSnap.exists()) {
                rawData = { id: user.id, ...(docSnap.data() || {}) };
                verifiedFromLiveDb = true;
              }
            } catch (e) {
              console.warn("Verify userDb warning:", e);
            }
          }

          // 2. Try admin central db only if live userDb wasn't available
          if (!verifiedFromLiveDb && currentUsername && rawProjectId) {
            try {
              const adminDocRef = doc(db, "users", currentUsername, "projects", rawProjectId, "db_collections", userPath, "docs", user.id);
              const adminSnap = await getDoc(adminDocRef);
              if (adminSnap.exists()) {
                rawData = { ...rawData, ...(adminSnap.data() || {}) };
              }
            } catch (e) {
              console.warn("Verify admin db warning:", e);
            }
          }

          if (isMounted) {
            const check = checkUserSuspendCapability(rawData);
            setHasSuspendField(check.hasSuspendField);
            setDetectedSuspendField(check.detectedField || "isSuspended");
            setCheckingDb(false);
          }
        } catch (err: any) {
          console.error("Error verifying database document for suspend fields:", err);
          if (isMounted) {
            setHasSuspendField(false);
            setDetectedSuspendField("isSuspended");
            setCheckingDb(false);
            setError(formatFirestoreError(err, "Failed to verify database permissions."));
          }
        }
      };

      verifyDatabaseDoc();

      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";

      const timer = setTimeout(() => setAnimateIn(true), 20);
      return () => clearTimeout(timer);
    } else {
      setAnimateIn(false);
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      const timer = setTimeout(() => {
        setShow(false);
      }, 300);
      return () => clearTimeout(timer);
    }
    return () => {
      isMounted = false;
    };
  }, [isOpen, user, userPath, userDb, currentUsername, rawProjectId]);

  if (!show || !user) return null;

  const rawCurrentValue = user[detectedSuspendField] ?? user.isSuspended ?? user.suspended ?? false;
  const currentIsSuspended = Boolean(rawCurrentValue);
  const targetSuspendStatus = !currentIsSuspended;

  const handleToggleSuspend = async () => {
    setSaving(true);
    setError("");

    try {
      const updates = {
        [detectedSuspendField]: targetSuspendStatus,
      };

      let updatedCount = 0;

      // 1. Update in userDb if present
      if (userDb) {
        try {
          const pathRef = resolveUserPathReference(userPath, userDb);
          const docRef = pathRef.type === "collection" ? doc(pathRef.ref, user.id) : doc(userDb, userPath, user.id);
          await setDoc(docRef, updates, { merge: true });
          updatedCount++;
        } catch (e) {
          console.warn("Update suspend in userDb warning:", e);
        }
      }

      // 2. Update in admin central db
      if (currentUsername && rawProjectId) {
        try {
          const adminDocRef = doc(db, "users", currentUsername, "projects", rawProjectId, "db_collections", userPath, "docs", user.id);
          await setDoc(adminDocRef, updates, { merge: true });
          updatedCount++;
        } catch (e) {
          console.warn("Update suspend in admin db warning:", e);
        }
      }

      if (updatedCount === 0) {
        const docRef = doc(db, userPath, user.id);
        await setDoc(docRef, updates, { merge: true });
      }

      onUpdated({ ...user, ...updates });
      onClose();
    } catch (err: any) {
      console.error("Error updating suspend status:", err);
      setError(formatFirestoreError(err, "Failed to update user suspension status."));
    } finally {
      setSaving(false);
    }
  };

  const name = user.name || user.fullName || user.displayName || user.username || "User";
  const username = user.username || user.name || "";
  const avatarUrl = getAvatarUrl(user);

  return (
    <>
      <div
        className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md transition-opacity duration-300 ease-in-out pointer-events-auto ${
          animateIn ? "opacity-100" : "opacity-0"
        }`}
        onClick={onClose}
      >
        <div
          className={`relative w-[92%] max-w-md sm:max-w-2xl md:max-w-3xl bg-zinc-900 border border-zinc-700/80 rounded-xl p-5 sm:p-6 shadow-2xl shadow-black/95 flex flex-col justify-between text-white transform transition-transform duration-300 ease-out max-h-[85vh] overflow-y-auto ${
            animateIn ? "scale-100 translate-y-0" : "scale-95 translate-y-4"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">
                  {checkingDb
                    ? "Checking Database..."
                    : targetSuspendStatus
                    ? "Suspend User"
                    : "Unsuspend User"}
                </h3>
                <p className="text-xs text-zinc-400">
                  {checkingDb
                    ? "Verifying database schema..."
                    : targetSuspendStatus
                    ? `Suspend user account (Field: ${detectedSuspendField})`
                    : `Restore user account (Field: ${detectedSuspendField})`}
                </p>
              </div>
              <button
                onClick={onClose}
                disabled={saving}
                className="px-2.5 py-1.5 rounded-md text-zinc-400 hover:text-white transition-colors hover:bg-zinc-800 flex items-center justify-center cursor-pointer disabled:opacity-50"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* User Header Summary */}
            <div className="flex items-center gap-3 p-3 bg-zinc-950/80 border border-zinc-800 rounded-lg">
              {avatarUrl ? (
                isVideoUrl(avatarUrl) ? (
                  <div
                    className="w-10 h-10 rounded-full overflow-hidden border border-zinc-700 cursor-pointer hover:opacity-90 transition-opacity relative group"
                    title="Click to view full screen"
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewPhoto?.(avatarUrl, user);
                    }}
                  >
                    <video
                      src={avatarUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-cover pointer-events-none"
                    />
                  </div>
                ) : (
                  <img
                    src={avatarUrl}
                    alt={String(name || "User")}
                    title="Click to view full screen"
                    className="w-10 h-10 rounded-full object-cover border border-zinc-700 cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewPhoto?.(avatarUrl, user);
                    }}
                  />
                )
              ) : (
                <div className="w-10 h-10 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-white text-xs font-bold select-none">
                  {(String(name || username || "U")[0]).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h4 className="text-xs sm:text-sm font-bold text-white truncate">{name}</h4>
                {username && <p className="text-xs font-mono text-zinc-400 truncate">@{username}</p>}
                <p className="text-[10px] font-mono text-zinc-600 mt-0.5">ID: {user.id}</p>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-md bg-red-500/20 border border-red-500/40 text-red-300 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Description message */}
            {checkingDb ? (
              <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-lg space-y-3 animate-pulse">
                <div className="w-full h-4 bg-zinc-800/60 rounded"></div>
                <div className="w-3/4 h-3 bg-zinc-800/40 rounded"></div>
              </div>
            ) : !hasSuspendField ? (
              <div className="p-4 bg-amber-950/40 border border-amber-500/40 rounded-lg space-y-2 text-amber-300">
                <p className="text-xs font-semibold flex items-center gap-2">
                  <UserX className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Suspend Feature Unavailable</span>
                </p>
                <p className="text-xs text-zinc-300">
                  No suspend field (such as <code className="text-amber-300 font-mono">isSuspended</code>, <code className="text-amber-300 font-mono">suspended</code>, etc.) was found in this user&apos;s database document. Please add a suspend field to your database schema to enable user suspension.
                </p>
              </div>
            ) : (
              <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-lg space-y-2">
                <p className="text-xs text-zinc-300">
                  {targetSuspendStatus ? (
                    <>
                      Are you sure you want to suspend <strong className="text-white">{name}</strong> (<code className="text-zinc-300 font-mono">@{username || user.id}</code>)? Suspending this user will temporarily restrict their account access (Field: <code className="text-amber-400 font-mono">{detectedSuspendField}</code>).
                    </>
                  ) : (
                    <>
                      Are you sure you want to unsuspend <strong className="text-white">{name}</strong> (<code className="text-zinc-300 font-mono">@{username || user.id}</code>)? Unsuspending this user will restore their account access (Field: <code className="text-amber-400 font-mono">{detectedSuspendField}</code>).
                    </>
                  )}
                </p>
              </div>
            )}
          </div>

          {/* Modal Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800 mt-4">
            {checkingDb ? (
              <div className="w-28 h-9 bg-zinc-800/60 rounded-md animate-pulse"></div>
            ) : (
              <button
                type="button"
                onClick={handleToggleSuspend}
                disabled={saving || !hasSuspendField}
                className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors shadow-sm ${
                  saving || !hasSuspendField
                    ? "bg-[#202022] text-zinc-500 border border-zinc-800 cursor-not-allowed"
                    : targetSuspendStatus
                    ? "bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
                    : "bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                }`}
              >
                {saving ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    {targetSuspendStatus ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                    <span>{targetSuspendStatus ? "Suspend User" : "Unsuspend User"}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

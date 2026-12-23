"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, deleteDoc } from "firebase/firestore";
import { resolveUserPathReference, UserDataRow, getAvatarUrl } from "@/lib/controllers/users/fetchUserData";
import { isVideoUrl } from "@/lib/controllers/users";

interface DeleteUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserDataRow | null;
  userPath: string;
  onDeleted: (userId: string) => void;
  userDb?: any;
  currentUsername?: string;
  rawProjectId?: string;
  onViewPhoto?: (url: string, user?: any) => void;
}

export default function DeleteUserModal({
  isOpen,
  onClose,
  user,
  userPath,
  onDeleted,
  userDb,
  currentUsername,
  rawProjectId,
  onViewPhoto,
}: DeleteUserModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      setShow(true);
      setConfirmText("");
      setError("");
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
  }, [isOpen]);

  if (!show || !user) return null;

  const name = user.name || user.fullName || user.displayName || user.username || "User";
  const username = user.username || user.name || user.id || "";
  const email = user.email || user.mail || "";
  const identifier = username;

  const isMatch = confirmText.trim() === String(identifier).trim();
  const canDelete = isMatch && !deleting;

  const handleDelete = async () => {
    if (!canDelete) return;
    setDeleting(true);
    setError("");

    try {
      let deletedCount = 0;

      // 1. Delete from live userDb if present
      if (userDb) {
        try {
          const pathRef = resolveUserPathReference(userPath, userDb);
          const docRef = pathRef.type === "collection" ? doc(pathRef.ref, user.id) : doc(userDb, userPath, user.id);
          await deleteDoc(docRef);
          deletedCount++;
        } catch (e) {
          console.warn("Delete from userDb warning:", e);
        }
      }

      // 2. Delete from Bengal Admin central DB docs path
      if (currentUsername && rawProjectId) {
        try {
          const adminDocRef = doc(db, "users", currentUsername, "projects", rawProjectId, "db_collections", userPath, "docs", user.id);
          await deleteDoc(adminDocRef);
          deletedCount++;
        } catch (e) {
          console.warn("Delete from admin db warning:", e);
        }
      }

      if (deletedCount === 0) {
        // Fallback default delete
        const docRef = doc(db, userPath, user.id);
        await deleteDoc(docRef);
      }

      onDeleted(user.id);
      onClose();
    } catch (err: any) {
      console.error("Error deleting user document:", err);
      setError(err.message || "Failed to delete user. Please check permissions.");
    } finally {
      setDeleting(false);
    }
  };

  const photoURL = getAvatarUrl(user);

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
                <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">Are you absolutely sure?</h3>
                <p className="text-xs text-zinc-400">This action cannot be undone.</p>
              </div>
              <button
                onClick={onClose}
                disabled={deleting}
                className="px-2.5 py-1.5 rounded-md text-zinc-400 hover:text-white transition-colors hover:bg-zinc-800 flex items-center justify-center cursor-pointer disabled:opacity-50"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* User Header Summary */}
            <div className="flex items-center gap-3 p-3 bg-zinc-950/80 border border-zinc-800 rounded-lg">
              {photoURL ? (
                isVideoUrl(photoURL) ? (
                  <div
                    className="w-10 h-10 rounded-full overflow-hidden border border-zinc-700 cursor-pointer hover:opacity-90 transition-opacity relative group"
                    title="Click to view full screen"
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewPhoto?.(photoURL, user);
                    }}
                  >
                    <video
                      src={photoURL}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-cover pointer-events-none"
                    />
                  </div>
                ) : (
                  <img
                    src={photoURL}
                    alt={String(name || "User")}
                    title="Click to view full screen"
                    className="w-10 h-10 rounded-full object-cover border border-zinc-700 cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewPhoto?.(photoURL, user);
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

            {/* Warning Banner */}
            <div className="p-4 rounded-lg bg-red-950/40 border border-red-900/60 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs leading-relaxed">
                <p className="font-bold text-red-300">Unexpected bad things will happen if you don't read this!</p>
                <p className="text-zinc-300">
                  This will permanently delete user <span className="font-mono font-bold text-white">{name}</span> from database collection <span className="font-mono font-bold text-white">{userPath}</span>. All associated records, permissions, tokens, and data fields will be wiped out immediately.
                </p>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-md bg-red-500/20 border border-red-500/40 text-red-300 text-xs font-medium">
                {error}
              </div>
            )}

            {/* Strict Verification Section */}
            <div className="space-y-3 pt-1">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-300">
                  To verify, type <span className="font-mono text-red-400 font-bold select-all">{identifier}</span> below:
                </label>
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={String(identifier)}
                  disabled={deleting}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-red-500 transition-colors placeholder:text-zinc-700"
                />
              </div>
            </div>
          </div>

          {/* Modal Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800 mt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={deleting}
              className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={!canDelete}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors duration-200 flex items-center gap-2 cursor-pointer border ${
                canDelete
                  ? "bg-red-600 hover:bg-red-500 text-white border-red-600"
                  : "bg-red-600/30 text-red-300/50 border-red-500/20 cursor-not-allowed"
              }`}
            >
              {deleting ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Deleting...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  <span>Delete User</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

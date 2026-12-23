"use client";

import React, { useEffect, useState } from "react";
import { X, AlertTriangle, Trash2 } from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, deleteDoc } from "firebase/firestore";
import { BannerDataRow, resolveBannerPathReference, formatFirestoreError } from "@/lib/controllers/banners";

interface DeleteAllBannersModalProps {
  isOpen: boolean;
  onClose: () => void;
  bannerPath: string;
  bannersCount: number;
  bannersList: BannerDataRow[];
  onAllDeleted: () => void;
  userDb?: any;
}

export default function DeleteAllBannersModal({
  isOpen,
  onClose,
  bannerPath,
  bannersCount,
  bannersList,
  onAllDeleted,
  userDb,
}: DeleteAllBannersModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [confirmText, setConfirmText] = useState("");

  useEffect(() => {
    if (isOpen) {
      setShow(true);
      setError("");
      setConfirmText("");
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

  useEffect(() => {
    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

  if (!show) return null;

  const isConfirmed = confirmText.trim().toUpperCase() === "DELETE ALL" || confirmText.trim().toUpperCase() === "DELETE";

  const handleDeleteAll = async () => {
    if (deleting || bannersCount === 0) return;

    setDeleting(true);
    setError("");

    try {
      const deletePromises = bannersList.map(async (banner) => {
        if (!banner.id) return;
        let deleted = false;
        if (userDb) {
          try {
            const pathRef = resolveBannerPathReference(bannerPath, userDb);
            const docRef = pathRef.type === "collection" ? doc(pathRef.ref, banner.id) : doc(userDb, bannerPath, banner.id);
            await deleteDoc(docRef);
            deleted = true;
          } catch (e) {
            console.warn("Delete all userDb doc warning:", e);
          }
        }
        if (!deleted) {
          const defaultDocRef = doc(db, bannerPath, banner.id);
          await deleteDoc(defaultDocRef);
        }
      });

      await Promise.all(deletePromises);

      onAllDeleted();
      onClose();
    } catch (err: any) {
      console.error("Error deleting all banners:", err);
      setError(formatFirestoreError(err, "Failed to delete all banners."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md transition-opacity duration-300 ease-in-out pointer-events-auto ${
        animateIn ? "opacity-100" : "opacity-0"
      }`}
      onClick={onClose}
      onWheel={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onTouchMove={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onScroll={(e) => e.stopPropagation()}
    >
      <div
        className={`relative w-[92%] max-w-md bg-zinc-900 border border-zinc-800 rounded-xl p-5 sm:p-6 shadow-2xl shadow-black/95 space-y-4 text-white transform transition-transform duration-300 ease-out font-sans ${
          animateIn ? "scale-100 translate-y-0" : "scale-95 translate-y-4"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div>
            <h3 className="text-base font-bold text-white tracking-tight">Delete All Banners</h3>
            <p className="text-xs text-zinc-400">Collection: {bannerPath}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="px-2.5 py-1.5 rounded-md text-zinc-400 hover:text-white transition-colors hover:bg-zinc-800 flex items-center justify-center cursor-pointer disabled:opacity-50"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Warning Alert Box */}
        <div className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-lg space-y-2 text-xs leading-relaxed text-red-300 font-sans">
          <div className="font-bold flex items-center gap-1.5 text-red-400 uppercase tracking-wider text-[11px]">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Critical Warning</span>
          </div>
          <p>
            You are about to permanently delete <strong className="text-white underline">{bannersCount} banner document(s)</strong> in collection <span className="font-mono text-zinc-200">{bannerPath}</span>.
          </p>
          <p className="text-[11px] text-red-400/90 font-semibold">
            This action cannot be undone. All banner images, links, and associated data will be removed forever.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-red-500/20 border border-red-500/40 text-red-300 text-xs font-medium">
            <span>{error}</span>
          </div>
        )}

        {/* Confirmation Input */}
        <div className="space-y-2 pt-1 font-mono text-xs">
          <label className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
            Type <span className="text-red-400 font-bold">DELETE ALL</span> to confirm:
          </label>
          <input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            disabled={deleting}
            placeholder="Type DELETE ALL..."
            className="w-full px-3.5 py-2.5 rounded-md bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-red-500 transition-colors placeholder:text-zinc-700"
          />
        </div>

        {/* Modal Action Buttons */}
        <div className="pt-3 flex items-center justify-end gap-3 border-t border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDeleteAll}
            disabled={deleting || !isConfirmed || bannersCount === 0}
            className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors flex items-center gap-2 disabled:opacity-40 cursor-pointer shadow-lg shadow-red-950/50"
          >
            {deleting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
                <span>Deleting All...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                <span>Delete All ({bannersCount})</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

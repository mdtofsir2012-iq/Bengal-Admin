"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, deleteDoc } from "firebase/firestore";
import { ProductDataRow, getProductImageUrl, detectImageUrl, isVideoUrl } from "@/lib/controllers/products";
import { resolveUserPathReference } from "@/lib/controllers/users/fetchUserData";

interface DeleteProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: ProductDataRow | null;
  productPath: string;
  onDeleted: (productId: string) => void;
  userDb?: any;
  currentUsername?: string;
  rawProjectId?: string;
  onViewPhoto?: (url: string, product?: any) => void;
}

export default function DeleteProductModal({
  isOpen,
  onClose,
  product,
  productPath,
  onDeleted,
  userDb,
  currentUsername,
  rawProjectId,
  onViewPhoto,
}: DeleteProductModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [checkingDb, setCheckingDb] = useState(true);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      setShow(true);
      setCheckingDb(true);
      setConfirmText("");
      setError("");
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";

      const timer = setTimeout(() => {
        setCheckingDb(false);
        setAnimateIn(true);
      }, 250);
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

  if (!show || !product) return null;

  const name = product.name || product.title || product.productName || product.label || "Product";
  const identifier = product.name || product.title || product.id || "";
  const photoURL = getProductImageUrl(product) || detectImageUrl(product) || "";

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
          const pathRef = resolveUserPathReference(productPath, userDb);
          const docRef = pathRef.type === "collection" ? doc(pathRef.ref, product.id) : doc(userDb, productPath, product.id);
          await deleteDoc(docRef);
          deletedCount++;
        } catch (e) {
          console.warn("Delete from userDb warning:", e);
        }
      }

      // 2. Delete from Bengal Admin central DB docs path
      if (currentUsername && rawProjectId) {
        try {
          const adminDocRef = doc(db, "users", currentUsername, "projects", rawProjectId, "db_collections", productPath, "docs", product.id);
          await deleteDoc(adminDocRef);
          deletedCount++;
        } catch (e) {
          console.warn("Delete from admin db warning:", e);
        }
      }

      if (deletedCount === 0) {
        // Fallback default delete
        const docRef = doc(db, productPath, product.id);
        await deleteDoc(docRef);
      }

      onDeleted(product.id);
      onClose();
    } catch (err: any) {
      console.error("Error deleting product document:", err);
      setError(err.message || "Failed to delete product. Please check permissions.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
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

            {/* Product Header Summary (Large Icon / Video Support) */}
            <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 bg-zinc-950/80 border border-zinc-800 rounded-lg">
              {photoURL ? (
                isVideoUrl(photoURL) ? (
                  <div
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-zinc-700 shadow-md cursor-pointer hover:opacity-95 transition-opacity relative group shrink-0"
                    title="Click to view full screen"
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewPhoto?.(photoURL, product);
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
                    alt={String(name || "Product")}
                    title="Click to view full screen"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-zinc-700 shadow-md cursor-pointer hover:opacity-95 transition-opacity shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewPhoto?.(photoURL, product);
                    }}
                  />
                )
              ) : (
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-zinc-800 border-2 border-zinc-700 flex items-center justify-center text-white text-base font-bold select-none shrink-0">
                  {(String(name || "P")[0]).toUpperCase()}
                </div>
              )}
              <div className="text-center sm:text-left min-w-0 flex-1">
                <h4 className="text-sm sm:text-base font-bold text-white truncate">{name}</h4>
                <p className="text-[11px] font-mono text-zinc-500 mt-0.5">ID: {product.id}</p>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-md bg-red-500/20 border border-red-500/40 text-red-300 text-xs font-medium">
                {error}
              </div>
            )}

            {checkingDb ? (
              <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-lg space-y-3 animate-pulse">
                <div className="w-full h-4 bg-zinc-800/60 rounded"></div>
                <div className="w-3/4 h-3 bg-zinc-800/40 rounded"></div>
              </div>
            ) : (
              <>
                {/* Warning Banner */}
                <div className="p-4 rounded-lg bg-red-950/40 border border-red-900/60 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs leading-relaxed">
                    <p className="font-bold text-red-300">Unexpected bad things will happen if you don't read this!</p>
                    <p className="text-zinc-300">
                      This will permanently delete product <span className="font-mono font-bold text-white">{name}</span> from database collection <span className="font-mono font-bold text-white">{productPath}</span>. All associated records and data fields will be wiped out immediately.
                    </p>
                  </div>
                </div>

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
              </>
            )}
          </div>

          {/* Modal Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800 mt-4">
            <button
              type="button"
              onClick={handleDelete}
              disabled={!canDelete || checkingDb}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors duration-200 flex items-center gap-2 cursor-pointer border ${
                canDelete && !checkingDb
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
                  <span>Delete Product</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

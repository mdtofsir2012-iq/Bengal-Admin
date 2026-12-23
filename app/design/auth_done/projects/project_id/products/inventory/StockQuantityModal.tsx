"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Save, AlertCircle, Layers, AlertTriangle } from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { ProductDataRow, getProductImageUrl, detectImageUrl, isVideoUrl, checkProductStockQtyCapability, checkProductLowStockThresholdCapability } from "@/lib/controllers/products";
import { resolveUserPathReference, formatFirestoreError } from "@/lib/controllers/users/fetchUserData";

interface StockQuantityModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: ProductDataRow | null;
  productPath: string;
  onUpdated: (updatedProduct: ProductDataRow) => void;
  userDb?: any;
  currentUsername?: string;
  rawProjectId?: string;
  onViewPhoto?: (url: string, product?: any) => void;
}

export default function StockQuantityModal({
  isOpen,
  onClose,
  product,
  productPath,
  onUpdated,
  userDb,
  currentUsername,
  rawProjectId,
  onViewPhoto,
}: StockQuantityModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [checkingDb, setCheckingDb] = useState(true);
  const [hasQtyField, setHasQtyField] = useState(true);
  const [detectedQtyField, setDetectedQtyField] = useState<string>("stockQuantity");
  const [qtyInput, setQtyInput] = useState<string>("");
  const [initialQtyInput, setInitialQtyInput] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [rawDocData, setRawDocData] = useState<Record<string, any>>({});
  const [error, setError] = useState("");

  const [thresholdVal, setThresholdVal] = useState<number | null>(null);
  const [thresholdField, setThresholdField] = useState<string | null>(null);
  const [toastAlert, setToastAlert] = useState<{ title: string; message: string } | null>(null);

  useEffect(() => {
    let isMounted = true;
    if (isOpen && product) {
      setShow(true);
      setError("");
      setCheckingDb(true);

      const verifyDatabaseDoc = async () => {
        try {
          let rawData: Record<string, any> = { ...product };
          let verifiedFromLiveDb = false;

          if (userDb) {
            try {
              const pathRef = resolveUserPathReference(productPath, userDb);
              const docRef = pathRef.type === "collection" ? doc(pathRef.ref, product.id) : doc(userDb, productPath, product.id);
              const docSnap = await getDoc(docRef);
              if (docSnap.exists()) {
                rawData = { id: product.id, ...(docSnap.data() || {}) };
                verifiedFromLiveDb = true;
              }
            } catch (e) {
              console.warn("Verify userDb warning:", e);
            }
          }

          if (!verifiedFromLiveDb && currentUsername && rawProjectId) {
            try {
              const adminDocRef = doc(db, "users", currentUsername, "projects", rawProjectId, "db_collections", productPath, "docs", product.id);
              const adminSnap = await getDoc(adminDocRef);
              if (adminSnap.exists()) {
                rawData = { ...rawData, ...(adminSnap.data() || {}) };
              }
            } catch (e) {
              console.warn("Verify admin db warning:", e);
            }
          }

          if (isMounted) {
            setRawDocData(rawData);
            const check = checkProductStockQtyCapability(rawData);
            setHasQtyField(check.hasQtyField);
            const qtyKey = check.detectedField || "stockQuantity";
            setDetectedQtyField(qtyKey);

            const qtyVal = rawData[qtyKey];
            const strQty = qtyVal !== undefined && qtyVal !== null ? String(qtyVal) : "0";

            setQtyInput(strQty);
            setInitialQtyInput(strQty);

            const threshCheck = checkProductLowStockThresholdCapability(rawData);
            if (threshCheck.hasThresholdField && threshCheck.detectedField) {
              const tVal = rawData[threshCheck.detectedField];
              if (tVal !== undefined && tVal !== null && !isNaN(Number(tVal))) {
                setThresholdVal(Number(tVal));
                setThresholdField(threshCheck.detectedField);
              } else {
                setThresholdVal(null);
                setThresholdField(null);
              }
            } else {
              setThresholdVal(null);
              setThresholdField(null);
            }

            setCheckingDb(false);
          }
        } catch (err: any) {
          console.error("Error verifying database document for stock quantity:", err);
          if (isMounted) {
            setHasQtyField(false);
            setDetectedQtyField("stockQuantity");
            const fallbackQty = product.stockQuantity !== undefined && product.stockQuantity !== null ? String(product.stockQuantity) : "0";
            setQtyInput(fallbackQty);
            setInitialQtyInput(fallbackQty);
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
  }, [isOpen, product, productPath, userDb, currentUsername, rawProjectId]);

  if (!show || !product) return null;

  const productName = rawDocData.name || rawDocData.title || rawDocData.productName || rawDocData.label || product?.name || product?.title || product?.productName || product?.label || "Product";
  const photoURL = getProductImageUrl(rawDocData) || getProductImageUrl(product) || detectImageUrl(rawDocData) || detectImageUrl(product) || "";

  const hasChanges = qtyInput !== initialQtyInput;

  const handleSaveQty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasChanges || !hasQtyField) return;

    const numVal = Number(qtyInput);
    if (isNaN(numVal) || numVal < 0) {
      setError("Please enter a valid non-negative stock quantity number.");
      return;
    }

    if (thresholdVal !== null && numVal <= thresholdVal) {
      setToastAlert({
        title: "Low Stock Warning",
        message: `Updated quantity (${numVal}) has dropped at or below the low stock threshold (${thresholdVal}) for ${productName}.`,
      });
    }

    setSaving(true);
    setError("");

    try {
      const dataToSave = { [detectedQtyField]: numVal };
      let updatedCount = 0;

      if (userDb) {
        try {
          const pathRef = resolveUserPathReference(productPath, userDb);
          const docRef = pathRef.type === "collection" ? doc(pathRef.ref, product.id) : doc(userDb, productPath, product.id);
          await setDoc(docRef, dataToSave, { merge: true });
          updatedCount++;
        } catch (e) {
          console.warn("Update stock quantity userDb warning:", e);
        }
      }

      if (currentUsername && rawProjectId) {
        try {
          const adminDocRef = doc(db, "users", currentUsername, "projects", rawProjectId, "db_collections", productPath, "docs", product.id);
          await setDoc(adminDocRef, dataToSave, { merge: true });
          updatedCount++;
        } catch (e) {
          console.warn("Update stock quantity admin db warning:", e);
        }
      }

      if (updatedCount === 0) {
        const docRef = doc(db, productPath, product.id);
        await setDoc(docRef, dataToSave, { merge: true });
      }

      const updatedProduct = { ...product, [detectedQtyField]: numVal };
      onUpdated(updatedProduct);
      onClose();
    } catch (err: any) {
      console.error("Error updating stock quantity:", err);
      setError(formatFirestoreError(err, "Failed to update stock quantity."));
    } finally {
      setSaving(false);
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
          className={`relative w-[92%] max-w-md sm:max-w-2xl md:max-w-3xl bg-zinc-900 border border-zinc-700/80 rounded-xl p-5 sm:p-6 shadow-2xl shadow-black/95 flex flex-col justify-between text-white transform transition-transform duration-300 ease-out ${
            animateIn ? "scale-100 translate-y-0" : "scale-95 translate-y-4"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <form onSubmit={handleSaveQty} className="space-y-4 flex flex-col justify-between h-full">
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">
                    Stock Quantity Management
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Manage available stock quantity for {productName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={saving}
                  className="px-2.5 py-1.5 rounded-md text-zinc-400 hover:text-white transition-colors hover:bg-zinc-800 flex items-center justify-center cursor-pointer disabled:opacity-50"
                  title="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Product Summary */}
              <div className="flex items-center gap-3 p-3 bg-zinc-950/80 border border-zinc-800 rounded-lg">
                {photoURL ? (
                  isVideoUrl(photoURL) ? (
                    <div
                      className="w-10 h-10 rounded-full overflow-hidden border border-zinc-700 cursor-pointer hover:opacity-95 transition-opacity relative group"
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
                      alt={String(productName || "Product")}
                      title="Click to view full screen"
                      className="w-10 h-10 rounded-full object-cover border border-zinc-700 cursor-pointer hover:opacity-95 transition-opacity"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewPhoto?.(photoURL, product);
                      }}
                    />
                  )
                ) : (
                  <div className="w-10 h-10 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-white text-xs font-bold select-none">
                    {(String(productName || "P")[0]).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs sm:text-sm font-bold text-white truncate">{productName}</h4>
                  <p className="text-[10px] font-mono text-zinc-600 mt-0.5">ID: {product.id}</p>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-md bg-red-500/20 border border-red-500/40 text-red-300 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {checkingDb ? (
                <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-lg space-y-3 animate-pulse">
                  <div className="w-full h-4 bg-zinc-800/60 rounded"></div>
                  <div className="w-3/4 h-3 bg-zinc-800/40 rounded"></div>
                </div>
              ) : !hasQtyField ? (
                <div className="p-4 bg-red-950/40 border border-red-500/40 rounded-lg space-y-2 text-red-300">
                  <p className="text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>Stock Quantity Field Unavailable</span>
                  </p>
                  <p className="text-xs text-zinc-300">
                    No quantity field (such as <code className="text-red-300 font-mono">stockQuantity</code>, <code className="text-red-300 font-mono">quantity</code>, <code className="text-red-300 font-mono">qty</code>, etc.) was found in this product&apos;s database document. Please add a stock quantity field to your database schema.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 pt-2">
                  <label className="block text-xs font-medium text-zinc-300">
                    Stock Quantity
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 text-zinc-400 select-none pointer-events-none">
                      <Layers className="w-4 h-4" />
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={qtyInput}
                      onChange={(e) => setQtyInput(e.target.value.replace(/\D/g, ""))}
                      disabled={saving}
                      placeholder="Enter available quantity..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-blue-500 transition-colors placeholder:text-zinc-600 disabled:opacity-50"
                      autoFocus
                    />
                  </div>
                  {thresholdVal !== null && (
                    <p className="text-[11px] font-mono text-zinc-500 mt-1">
                      Low stock threshold set at <span className="text-amber-400 font-bold">{thresholdVal}</span> units.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800 mt-4">
              <button
                type="submit"
                disabled={saving || checkingDb || !hasQtyField || !hasChanges}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors shadow-sm ${
                  saving || checkingDb || !hasQtyField || !hasChanges
                    ? "bg-[#27272A] text-zinc-500 cursor-not-allowed"
                    : "bg-[#1D4ED8] hover:bg-[#1a44c7] text-white cursor-pointer"
                }`}
              >
                {saving ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className={`w-4 h-4 ${!hasChanges ? "text-zinc-500" : "text-[#E0E0E0] hover:text-[#FFFFFF]"}`} />
                    <span>Save</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {toastAlert && typeof document !== "undefined" && createPortal(
        <div className="fixed bottom-5 right-5 z-[99999] max-w-sm w-full bg-zinc-900 border border-amber-500/60 text-white rounded-xl p-4 shadow-2xl shadow-black/95 flex items-start gap-3 transition-all duration-300 ease-out transform animate-in fade-in slide-in-from-bottom-5">
          <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400 shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0 space-y-1">
            <h5 className="text-xs font-bold text-amber-300 tracking-wide uppercase flex items-center justify-between">
              <span>{toastAlert.title}</span>
              <span className="text-[10px] text-zinc-400 font-mono">3s notice</span>
            </h5>
            <p className="text-xs text-zinc-200 leading-snug font-sans">
              {toastAlert.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setToastAlert(null)}
            className="text-zinc-400 hover:text-white p-1 rounded-md hover:bg-zinc-800 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>,
        document.body
      )}
    </>
  );
}

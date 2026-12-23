"use client";

import React, { useEffect, useState, useRef, useMemo } from "react";
import { X, Save, AlertCircle } from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { ProductDataRow, getProductImageUrl, detectImageUrl, isVideoUrl, checkProductStockStatusCapability } from "@/lib/controllers/products";
import { resolveUserPathReference, formatFirestoreError } from "@/lib/controllers/users/fetchUserData";

interface StockStatusModalProps {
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

function StockStatusSelect({
  value,
  options,
  onChange,
  disabled,
}: {
  value: any;
  options: { label: string; value: any }[];
  onChange: (val: any) => void;
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white font-mono text-xs text-left flex items-center justify-between focus:outline-none focus:border-blue-500 transition-colors disabled:opacity-50 cursor-pointer"
      >
        <span className="truncate">{selectedOption ? selectedOption.label : String(value ?? "In Stock")}</span>
        <svg className={`w-4 h-4 text-zinc-400 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 z-[9999] bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl max-h-60 overflow-hidden font-mono text-xs flex flex-col transition-all duration-200 ease-out transform origin-top animate-in fade-in zoom-in-95">
          <div className="overflow-y-auto p-1 space-y-0.5 flex-1">
            {options.map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded transition-colors cursor-pointer ${
                  opt.value === value ? "bg-blue-600 text-white font-bold" : "text-zinc-300 hover:bg-zinc-800 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function StockStatusModal({
  isOpen,
  onClose,
  product,
  productPath,
  onUpdated,
  userDb,
  currentUsername,
  rawProjectId,
  onViewPhoto,
}: StockStatusModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checkingDb, setCheckingDb] = useState(true);
  const [hasStockField, setHasStockField] = useState(true);
  const [detectedStockField, setDetectedStockField] = useState<string>("inStock");
  const [stockStatusInput, setStockStatusInput] = useState<string>("instock");
  const [initialStockStatusInput, setInitialStockStatusInput] = useState<string>("instock");
  const [rawDocData, setRawDocData] = useState<Record<string, any>>({});
  const [error, setError] = useState("");

  const stockStatusOptions = useMemo(() => [
    { label: "In Stock", value: "instock" },
    { label: "Out of Stock", value: "outofstock" },
    { label: "Pre-order", value: "preorder" },
  ], []);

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
            const check = checkProductStockStatusCapability(rawData);
            setHasStockField(check.hasStockField);
            const field = check.detectedField || "inStock";
            setDetectedStockField(field);

            const val = rawData[field] ?? true;
            let statusVal = "instock";
            if (val === false || val === "out" || val === "false" || Number(val) === 0) {
              statusVal = "outofstock";
            } else if (val === "preorder" || val === "pre-order") {
              statusVal = "preorder";
            }

            setStockStatusInput(statusVal);
            setInitialStockStatusInput(statusVal);
            setCheckingDb(false);
          }
        } catch (err: any) {
          console.error("Error verifying database document for stock fields:", err);
          if (isMounted) {
            setHasStockField(false);
            setDetectedStockField("inStock");
            setStockStatusInput("instock");
            setInitialStockStatusInput("instock");
            setCheckingDb(false);
            setError(formatFirestoreError(err, "Failed to verify database permissions."));
          }
        }
      };

      verifyDatabaseDoc();
      const timer = setTimeout(() => setAnimateIn(true), 20);
      return () => clearTimeout(timer);
    } else {
      setAnimateIn(false);
      const timer = setTimeout(() => {
        setShow(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen, product, productPath, userDb, currentUsername, rawProjectId]);

  if (!show || !product) return null;

  const productName = rawDocData.name || rawDocData.title || rawDocData.productName || rawDocData.label || product?.name || product?.title || product?.productName || product?.label || "Product";
  const photoURL = getProductImageUrl(rawDocData) || getProductImageUrl(product) || detectImageUrl(rawDocData) || detectImageUrl(product) || "";

  const hasChanges = stockStatusInput !== initialStockStatusInput;

  const handleSaveStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasChanges || !hasStockField) return;

    setSaving(true);
    setError("");

    try {
      let savedVal: any = true;
      if (stockStatusInput === "outofstock") {
        savedVal = false;
      } else if (stockStatusInput === "preorder") {
        savedVal = "preorder";
      } else {
        savedVal = true;
      }

      const dataToSave = { [detectedStockField]: savedVal };
      let updatedCount = 0;

      if (userDb) {
        try {
          const pathRef = resolveUserPathReference(productPath, userDb);
          const docRef = pathRef.type === "collection" ? doc(pathRef.ref, product.id) : doc(userDb, productPath, product.id);
          await setDoc(docRef, dataToSave, { merge: true });
          updatedCount++;
        } catch (e) {
          console.warn("Update stock userDb warning:", e);
        }
      }

      if (currentUsername && rawProjectId) {
        try {
          const adminDocRef = doc(db, "users", currentUsername, "projects", rawProjectId, "db_collections", productPath, "docs", product.id);
          await setDoc(adminDocRef, dataToSave, { merge: true });
          updatedCount++;
        } catch (e) {
          console.warn("Update stock admin db warning:", e);
        }
      }

      if (updatedCount === 0) {
        const docRef = doc(db, productPath, product.id);
        await setDoc(docRef, dataToSave, { merge: true });
      }

      const updatedProduct = { ...product, [detectedStockField]: savedVal };
      onUpdated(updatedProduct);
      onClose();
    } catch (err: any) {
      console.error("Error updating stock status:", err);
      setError(formatFirestoreError(err, "Failed to update product stock status."));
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
          <form onSubmit={handleSaveStock} className="space-y-4 flex flex-col justify-between h-full">
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">
                    Stock Status
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Manage inventory stock status for {productName}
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
              ) : !hasStockField ? (
                <div className="p-4 bg-red-950/40 border border-red-500/40 rounded-lg space-y-2 text-red-300">
                  <p className="text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>Stock Feature Unavailable</span>
                  </p>
                  <p className="text-xs text-zinc-300">
                    No stock field (such as <code className="text-red-300 font-mono">inStock</code>, <code className="text-red-300 font-mono">stock</code>, <code className="text-red-300 font-mono">inventory</code>, etc.) was found in this product&apos;s database document. Please add a stock field to your database schema to enable stock management.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 pt-2">
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-zinc-300">
                      Stock Status
                    </label>
                    <StockStatusSelect
                      value={stockStatusInput}
                      options={stockStatusOptions}
                      onChange={(val) => setStockStatusInput(val)}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800 mt-4">
              <button
                type="submit"
                disabled={saving || checkingDb || !hasStockField || !hasChanges}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors shadow-sm ${
                  saving || checkingDb || !hasStockField || !hasChanges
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
    </>
  );
}

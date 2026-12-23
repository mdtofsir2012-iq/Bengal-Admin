"use client";

import React, { useEffect, useState, useRef, useMemo } from "react";
import { X, Save, AlertCircle, BellRing } from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { ProductDataRow, getProductImageUrl, detectImageUrl, isVideoUrl, checkProductLowStockThresholdCapability, checkProductStockQtyCapability } from "@/lib/controllers/products";
import { resolveUserPathReference, formatFirestoreError } from "@/lib/controllers/users/fetchUserData";

interface LowStockThresholdModalProps {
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

interface FieldOption {
  label: string;
  value: string;
}

interface IntervalOption {
  label: string;
  value: string;
}

const POPULAR_INTERVAL_OPTIONS: IntervalOption[] = [
  { label: "2 Minutes", value: "2" },
  { label: "5 Minutes", value: "5" },
  { label: "15 Minutes", value: "15" },
  { label: "30 Minutes", value: "30" },
  { label: "1 Hour", value: "60" },
  { label: "6 Hours", value: "360" },
  { label: "12 Hours", value: "720" },
  { label: "24 Hours", value: "1440" },
  { label: "Custom", value: "custom" },
];

function ThresholdFieldSelect({
  value,
  options,
  onChange,
  disabled,
}: {
  value: string;
  options: FieldOption[];
  onChange: (val: string) => void;
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.value === value) || { label: value, value };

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
        <span className="truncate">{selectedOption ? selectedOption.label : String(value ?? "")}</span>
        <svg className={`w-4 h-4 text-zinc-400 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute bottom-full left-0 right-0 mb-1 z-[9999] bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl max-h-60 overflow-hidden font-mono text-xs flex flex-col transition-all duration-200 ease-out transform origin-bottom animate-in fade-in zoom-in-95">
          <div className="overflow-y-auto p-1 space-y-0.5 flex-1">
            {options.map((opt) => (
              <button
                key={opt.value}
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

function IntervalSelect({
  value,
  options,
  onChange,
  disabled,
}: {
  value: string;
  options: IntervalOption[];
  onChange: (val: string) => void;
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.value === value) || { label: "Custom", value: "custom" };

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
        <span className="truncate">{selectedOption ? selectedOption.label : String(value ?? "")}</span>
        <svg className={`w-4 h-4 text-zinc-400 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute bottom-full left-0 right-0 mb-1 z-[9999] bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl max-h-60 overflow-hidden font-mono text-xs flex flex-col transition-all duration-200 ease-out transform origin-bottom animate-in fade-in zoom-in-95">
          <div className="overflow-y-auto p-1 space-y-0.5 flex-1">
            {options.map((opt) => (
              <button
                key={opt.value}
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

function UnitSelect({
  value,
  onChange,
  disabled,
}: {
  value: "seconds" | "minutes" | "hours";
  onChange: (val: "seconds" | "minutes" | "hours") => void;
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const options = [
    { label: "Seconds", value: "seconds" },
    { label: "Minutes", value: "minutes" },
    { label: "Hours", value: "hours" },
  ];

  const selectedOption = options.find((o) => o.value === value) || options[1];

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
        <span className="truncate">{selectedOption ? selectedOption.label : String(value ?? "")}</span>
        <svg className={`w-4 h-4 text-zinc-400 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute bottom-full left-0 right-0 mb-1 z-[9999] bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl max-h-60 overflow-hidden font-mono text-xs flex flex-col transition-all duration-200 ease-out transform origin-bottom animate-in fade-in zoom-in-95">
          <div className="overflow-y-auto p-1 space-y-0.5 flex-1">
            {options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value as any);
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

export default function LowStockThresholdModal({
  isOpen,
  onClose,
  product,
  productPath,
  onUpdated,
  userDb,
  currentUsername,
  rawProjectId,
  onViewPhoto,
}: LowStockThresholdModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [checkingDb, setCheckingDb] = useState(true);
  const [hasThresholdField, setHasThresholdField] = useState(true);
  const [hasQtyField, setHasQtyField] = useState(true);

  const [rawDocData, setRawDocData] = useState<Record<string, any>>({});
  const [availableFieldOptions, setAvailableFieldOptions] = useState<FieldOption[]>([]);
  const [selectedField, setSelectedField] = useState<string>("lowStockThreshold");
  const [initialSelectedField, setInitialSelectedField] = useState<string>("lowStockThreshold");

  const [thresholdInput, setThresholdInput] = useState<string>("5");
  const [initialThresholdInput, setInitialThresholdInput] = useState<string>("5");

  const [selectedIntervalOption, setSelectedIntervalOption] = useState<string>("15");
  const [initialIntervalOption, setInitialIntervalOption] = useState<string>("15");
  const [customIntervalValue, setCustomIntervalValue] = useState<string>("15");
  const [initialCustomIntervalValue, setInitialCustomIntervalValue] = useState<string>("15");
  const [customIntervalUnit, setCustomIntervalUnit] = useState<"seconds" | "minutes" | "hours">("minutes");
  const [initialCustomIntervalUnit, setInitialCustomIntervalUnit] = useState<"seconds" | "minutes" | "hours">("minutes");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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

            // Check stock quantity capability first
            const qtyCheck = checkProductStockQtyCapability(rawData);
            setHasQtyField(qtyCheck.hasQtyField);

            // Collect available numeric fields for threshold selection
            const numericKeys = Object.keys(rawData).filter((k) => {
              if (k === "id") return false;
              const v = rawData[k];
              return typeof v === "number" || (typeof v === "string" && !isNaN(Number(v)) && v.trim() !== "");
            });

            const fieldOpts: FieldOption[] = numericKeys.map((k) => ({
              label: k,
              value: k,
            }));

            if (fieldOpts.length === 0) {
              fieldOpts.push({ label: "lowStockThreshold", value: "lowStockThreshold" });
            }
            setAvailableFieldOptions(fieldOpts);

            const check = checkProductLowStockThresholdCapability(rawData);
            setHasThresholdField(check.hasThresholdField);
            const field = check.detectedField || (numericKeys.length > 0 ? numericKeys[0] : "lowStockThreshold");
            setSelectedField(field);
            setInitialSelectedField(field);

            const val = rawData[field] !== undefined && rawData[field] !== null ? String(rawData[field]) : "5";
            setThresholdInput(val);
            setInitialThresholdInput(val);

            // Check alert interval configuration if stored
            const intervalVal = rawData.lowStockAlertInterval ?? rawData.alertInterval ?? "15";
            const strInterval = String(intervalVal);
            if (["2", "5", "15", "30", "60", "360", "720", "1440"].includes(strInterval)) {
              setSelectedIntervalOption(strInterval);
              setInitialIntervalOption(strInterval);
            } else {
              setSelectedIntervalOption("custom");
              setInitialIntervalOption("custom");
              setCustomIntervalValue(strInterval);
              setInitialCustomIntervalValue(strInterval);
            }

            setCheckingDb(false);
          }
        } catch (err: any) {
          console.error("Error verifying database document for low stock threshold:", err);
          if (isMounted) {
            setHasThresholdField(false);
            setHasQtyField(true);
            setSelectedField("lowStockThreshold");
            setInitialSelectedField("lowStockThreshold");
            setThresholdInput("5");
            setInitialThresholdInput("5");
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
  }, [isOpen, product, productPath, userDb, currentUsername, rawProjectId]);

  if (!show || !product) return null;

  const productName = rawDocData.name || rawDocData.title || rawDocData.productName || rawDocData.label || product?.name || product?.title || product?.productName || product?.label || "Product";
  const photoURL = getProductImageUrl(rawDocData) || getProductImageUrl(product) || detectImageUrl(rawDocData) || detectImageUrl(product) || "";

  const hasChanges =
    thresholdInput !== initialThresholdInput ||
    selectedField !== initialSelectedField ||
    selectedIntervalOption !== initialIntervalOption ||
    (selectedIntervalOption === "custom" &&
      (customIntervalValue !== initialCustomIntervalValue || customIntervalUnit !== initialCustomIntervalUnit));

  const canSave = hasQtyField && (!hasThresholdField || hasChanges);

  const handleFieldChange = (newField: string) => {
    setSelectedField(newField);
    if (rawDocData[newField] !== undefined && rawDocData[newField] !== null) {
      setThresholdInput(String(rawDocData[newField]));
    }
  };

  const handleIntervalOptionChange = (newOption: string) => {
    setSelectedIntervalOption(newOption);
    if (error) setError("");
  };

  const handleSaveThreshold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;

    const numericVal = Number(thresholdInput);
    if (thresholdInput.trim() === "" || isNaN(numericVal) || numericVal < 5) {
      setError("Low stock threshold cannot be less than 5");
      return;
    }

    let numericInterval = 15;
    if (selectedIntervalOption === "custom") {
      const val = Number(customIntervalValue);
      if (customIntervalValue.trim() === "" || isNaN(val) || val <= 0) {
        setError("Custom interval value must be a valid number greater than 0");
        return;
      }
      if (customIntervalUnit === "seconds") {
        numericInterval = val / 60;
      } else if (customIntervalUnit === "hours") {
        numericInterval = val * 60;
      } else {
        numericInterval = val;
      }
    } else {
      numericInterval = Number(selectedIntervalOption);
    }

    setSaving(true);
    setError("");

    try {
      const dataToSave: Record<string, any> = {
        [selectedField]: numericVal,
        lowStockAlertInterval: numericInterval,
      };

      let updatedCount = 0;

      if (userDb) {
        try {
          const pathRef = resolveUserPathReference(productPath, userDb);
          const docRef = pathRef.type === "collection" ? doc(pathRef.ref, product.id) : doc(userDb, productPath, product.id);
          await setDoc(docRef, dataToSave, { merge: true });
          updatedCount++;
        } catch (e) {
          console.warn("Update threshold userDb warning:", e);
        }
      }

      if (currentUsername && rawProjectId) {
        try {
          const adminDocRef = doc(db, "users", currentUsername, "projects", rawProjectId, "db_collections", productPath, "docs", product.id);
          await setDoc(adminDocRef, dataToSave, { merge: true });
          updatedCount++;
        } catch (e) {
          console.warn("Update threshold admin db warning:", e);
        }
      }

      if (updatedCount === 0) {
        const docRef = doc(db, productPath, product.id);
        await setDoc(docRef, dataToSave, { merge: true });
      }

      const updatedProduct = { ...product, ...dataToSave };
      onUpdated(updatedProduct);
      onClose();
    } catch (err: any) {
      console.error("Error updating low stock threshold:", err);
      setError(formatFirestoreError(err, "Failed to update low stock threshold."));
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
          className={`relative w-[92%] max-w-md sm:max-w-2xl md:max-w-3xl bg-zinc-900 border border-zinc-700/80 rounded-xl p-5 sm:p-6 shadow-2xl shadow-black/95 flex flex-col justify-between text-white transform transition-transform duration-300 ease-out max-h-[85vh] overflow-y-auto ${
            animateIn ? "scale-100 translate-y-0" : "scale-95 translate-y-4"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <form onSubmit={handleSaveThreshold} className="space-y-4 flex flex-col justify-between h-full">
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">
                    Low Stock Alert Threshold
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Set minimum stock quantity threshold before trigger alert for {productName}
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
                      className="w-10 h-10 rounded-full overflow-hidden border border-zinc-700 cursor-pointer hover:opacity-90 transition-opacity relative group"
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
                      className="w-10 h-10 rounded-full object-cover border border-zinc-700 cursor-pointer hover:opacity-90 transition-opacity"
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
                    <span>Stock Quantity Field Required</span>
                  </p>
                  <p className="text-xs text-zinc-300">
                    Low Stock Alert Threshold requires a Stock Quantity field (such as <code className="text-red-300 font-mono">stockQuantity</code> or <code className="text-red-300 font-mono">quantity</code>) to be present in this product&apos;s database document. Please add a stock quantity field first before setting threshold alerts.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 pt-1">
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-zinc-300">
                      Threshold Field Name
                    </label>
                    <ThresholdFieldSelect
                      value={selectedField}
                      options={availableFieldOptions}
                      onChange={handleFieldChange}
                      disabled={saving}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-zinc-300">
                      Minimum Stock Threshold Value
                    </label>
                    <div className="relative flex items-center">
                      <span className="absolute left-3.5 text-zinc-400 select-none pointer-events-none">
                        <BellRing className="w-4 h-4" />
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={thresholdInput}
                        onChange={(e) => setThresholdInput(e.target.value.replace(/\D/g, ""))}
                        disabled={saving}
                        placeholder="e.g. 5"
                        className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-blue-500 transition-colors placeholder:text-zinc-600 disabled:opacity-50"
                      />
                    </div>
                    <p className="text-[11px] font-mono text-zinc-500">
                      Alert notifications trigger automatically when stock quantity falls at or below this value.
                    </p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-zinc-800">
                    <label className="block text-xs font-medium text-zinc-300">
                      Low Stock Alert Check Interval
                    </label>
                    <IntervalSelect
                      value={selectedIntervalOption}
                      options={POPULAR_INTERVAL_OPTIONS}
                      onChange={handleIntervalOptionChange}
                      disabled={saving}
                    />
                  </div>

                  {selectedIntervalOption === "custom" && (
                    <div className="space-y-2 p-3 bg-zinc-950/80 border border-zinc-800 rounded-lg">
                      <label className="block text-xs font-medium text-zinc-300">
                        Custom Interval Duration & Unit
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={customIntervalValue}
                          onChange={(e) => setCustomIntervalValue(e.target.value.replace(/\D/g, ""))}
                          disabled={saving}
                          placeholder="Value..."
                          className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-blue-500 transition-colors"
                        />
                        <UnitSelect
                          value={customIntervalUnit}
                          onChange={(unit) => setCustomIntervalUnit(unit)}
                          disabled={saving}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800 mt-4">
              <button
                type="submit"
                disabled={saving || checkingDb || !canSave}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors shadow-sm ${
                  saving || checkingDb || !canSave
                    ? "bg-[#27272A] text-zinc-500 cursor-not-allowed"
                    : "bg-[#1D4ED8] hover:bg-[#1a44c7] text-white cursor-pointer"
                }`}
              >
                {saving ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a88 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className={`w-4 h-4 ${!canSave ? "text-zinc-500" : "text-[#E0E0E0] hover:text-[#FFFFFF]"}`} />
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

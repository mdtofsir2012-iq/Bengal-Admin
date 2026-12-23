"use client";

import React, { useEffect, useState, useRef, useMemo } from "react";
import { X, Save, AlertCircle, TrendingDown, TrendingUp } from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc, deleteField } from "firebase/firestore";
import { ProductDataRow, getProductImageUrl, detectImageUrl, isVideoUrl, checkProductPriceCapability, WORLD_CURRENCIES } from "@/lib/controllers/products";
import { resolveUserPathReference, formatFirestoreError } from "@/lib/controllers/users/fetchUserData";

interface AdjustPriceModalProps {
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

function CurrencySelect({
  value,
  options,
  onChange,
  disabled,
}: {
  value: string;
  options: { code: string; symbol: string; name: string }[];
  onChange: (val: string) => void;
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const selectedItemRef = useRef<HTMLButtonElement>(null);

  const selectedCurr = options.find((c) => c.code === value) || options[0];

  const filtered = useMemo(() => {
    if (!search.trim()) return options;
    const q = search.toLowerCase();
    return options.filter((c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.symbol.includes(q));
  }, [options, search]);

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

  useEffect(() => {
    if (isOpen && selectedItemRef.current) {
      selectedItemRef.current.scrollIntoView({ block: "nearest", behavior: "auto" });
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
        <span className="truncate">{selectedCurr ? `${selectedCurr.code} (${selectedCurr.symbol}) - ${selectedCurr.name}` : value}</span>
        <svg className={`w-4 h-4 text-zinc-400 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 z-[9999] bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl max-h-60 overflow-hidden font-mono text-xs flex flex-col transition-all duration-200 ease-out">
          <div className="p-2 border-b border-zinc-800 sticky top-0 bg-zinc-900 z-10">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search currency..."
              className="w-full px-2.5 py-1.5 rounded bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-blue-500 placeholder:text-zinc-600"
              autoFocus
            />
          </div>
          <div className="overflow-y-auto p-1 space-y-0.5 flex-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-2 text-zinc-500 text-center">No currencies found</div>
            ) : (
              filtered.map((curr) => (
                <button
                  key={curr.code}
                  ref={curr.code === value ? selectedItemRef : undefined}
                  type="button"
                  onClick={() => {
                    onChange(curr.code);
                    setIsOpen(false);
                    setSearch("");
                  }}
                  className={`w-full text-left px-3 py-2 rounded transition-colors cursor-pointer ${
                    curr.code === value ? "bg-blue-600 text-white font-bold" : "text-zinc-300 hover:bg-zinc-800 hover:text-white"
                  }`}
                >
                  <span className="font-bold">{curr.code} ({curr.symbol})</span> - {curr.name}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdjustPriceModal({
  isOpen,
  onClose,
  product,
  productPath,
  onUpdated,
  userDb,
  currentUsername,
  rawProjectId,
  onViewPhoto,
}: AdjustPriceModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checkingDb, setCheckingDb] = useState(true);
  const [hasPriceField, setHasPriceField] = useState(true);
  const [detectedPriceField, setDetectedPriceField] = useState<string>("price");

  const [basePriceInput, setBasePriceInput] = useState<string>("");
  const [initialBasePriceInput, setInitialBasePriceInput] = useState<string>("");
  const [decreasePriceInput, setDecreasePriceInput] = useState<string>("");
  const [initialDecreasePriceInput, setInitialDecreasePriceInput] = useState<string>("");
  const [increasePriceInput, setIncreasePriceInput] = useState<string>("");
  const [initialIncreasePriceInput, setInitialIncreasePriceInput] = useState<string>("");

  const [priceStrategyInput, setPriceStrategyInput] = useState<string>("same");
  const [initialPriceStrategyInput, setInitialPriceStrategyInput] = useState<string>("same");

  const [currencyInput, setCurrencyInput] = useState<string>("USD");
  const [initialCurrencyInput, setInitialCurrencyInput] = useState<string>("USD");

  const [rawDocData, setRawDocData] = useState<Record<string, any>>({});
  const [error, setError] = useState("");
  const [showDiscardModal, setShowDiscardModal] = useState(false);

  const hasChanges =
    basePriceInput !== initialBasePriceInput ||
    decreasePriceInput !== initialDecreasePriceInput ||
    increasePriceInput !== initialIncreasePriceInput ||
    priceStrategyInput !== initialPriceStrategyInput ||
    currencyInput !== initialCurrencyInput;

  const isStrategyValid = useMemo(() => {
    if (priceStrategyInput === "decrease") {
      return decreasePriceInput.trim() !== "";
    }
    if (priceStrategyInput === "increase") {
      return increasePriceInput.trim() !== "";
    }
    return true;
  }, [priceStrategyInput, decreasePriceInput, increasePriceInput]);

  const canSave = hasChanges && hasPriceField && isStrategyValid;

  const requestClose = () => {
    if (hasChanges && !saving) {
      setShowDiscardModal(true);
    } else {
      onClose();
    }
  };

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
            const check = checkProductPriceCapability(rawData);
            setHasPriceField(check.hasPriceField);

            const keys = Object.keys(rawData).filter((k) => k !== "id");
            const priceKey = check.detectedFields[0] || keys.find((k) => /price|cost|amount|rate/i.test(k) && !k.endsWith("De") && !k.endsWith("In") && !k.toLowerCase().includes("status")) || "price";
            const currencyKey = keys.find((k) => /currency|curr|symbol/i.test(k)) || "currency";

            setDetectedPriceField(priceKey);

            const statusKey = keys.find((k) => k.toLowerCase() === `${priceKey}status` || k.toLowerCase() === "pricestatus") || `${priceKey}Status`;
            const currentStatus = rawData[statusKey] || (rawData[`${priceKey}De`] !== undefined ? "decrease" : rawData[`${priceKey}In`] !== undefined ? "increase" : "same");

            const baseVal = rawData[priceKey];
            const deVal = rawData[`${priceKey}De`];
            const inVal = rawData[`${priceKey}In`];

            const parseNumeric = (val: any) => {
              const str = val !== undefined && val !== null ? String(val) : "";
              const found = WORLD_CURRENCIES.find((c) => str.startsWith(c.symbol) || str.endsWith(c.symbol) || str.includes(c.symbol));
              return found ? str.replace(found.symbol, "").trim() : str;
            };

            const baseStr = parseNumeric(baseVal);
            const deStr = parseNumeric(deVal);
            const inStr = parseNumeric(inVal);

            let matchedCode = "USD";
            if (rawData[currencyKey]) {
              matchedCode = String(rawData[currencyKey]);
            } else if (product.currency || product.currencyCode) {
              matchedCode = String(product.currency || product.currencyCode);
            } else {
              const foundCurrency = WORLD_CURRENCIES.find((c) => String(baseVal).includes(c.symbol));
              if (foundCurrency) matchedCode = foundCurrency.code;
            }

            setBasePriceInput(baseStr);
            setInitialBasePriceInput(baseStr);
            setDecreasePriceInput(deStr);
            setInitialDecreasePriceInput(deStr);
            setIncreasePriceInput(inStr);
            setInitialIncreasePriceInput(inStr);
            setCurrencyInput(matchedCode);
            setInitialCurrencyInput(matchedCode);
            setPriceStrategyInput(currentStatus);
            setInitialPriceStrategyInput(currentStatus);

            setCheckingDb(false);
          }
        } catch (err: any) {
          console.error("Error verifying database document for price field:", err);
          if (isMounted) {
            const check = checkProductPriceCapability(product);
            setHasPriceField(check.hasPriceField);
            setDetectedPriceField(check.detectedFields[0] || "price");
            const fallbackPrice = product.price !== undefined && product.price !== null ? String(product.price) : "";
            const fallbackDe = product.priceDe !== undefined && product.priceDe !== null ? String(product.priceDe) : "";
            const fallbackIn = product.priceIn !== undefined && product.priceIn !== null ? String(product.priceIn) : "";

            const parseNumeric = (val: string) => {
              const found = WORLD_CURRENCIES.find((c) => val.startsWith(c.symbol) || val.endsWith(c.symbol) || val.includes(c.symbol));
              return found ? val.replace(found.symbol, "").trim() : val;
            };

            setBasePriceInput(parseNumeric(fallbackPrice));
            setInitialBasePriceInput(parseNumeric(fallbackPrice));
            setDecreasePriceInput(parseNumeric(fallbackDe));
            setInitialDecreasePriceInput(parseNumeric(fallbackDe));
            setIncreasePriceInput(parseNumeric(fallbackIn));
            setInitialIncreasePriceInput(parseNumeric(fallbackIn));
            setCurrencyInput("USD");
            setInitialCurrencyInput("USD");
            setPriceStrategyInput(fallbackDe ? "decrease" : fallbackIn ? "increase" : "same");
            setInitialPriceStrategyInput(fallbackDe ? "decrease" : fallbackIn ? "increase" : "same");

            setCheckingDb(false);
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

  const formatFieldName = (key: string) => {
    return key.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase());
  };

  const currentCurrencySymbol = WORLD_CURRENCIES.find((c) => c.code === currencyInput)?.symbol || currencyInput;

  const handleSavePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasChanges || !hasPriceField) return;

    const baseNum = Number(basePriceInput);
    if (basePriceInput.trim() !== "" && (isNaN(baseNum) || baseNum < 0)) {
      setError("Base price cannot be less than 0");
      return;
    }

    const deNum = Number(decreasePriceInput);
    if (priceStrategyInput === "decrease" && decreasePriceInput.trim() !== "" && (isNaN(deNum) || deNum < 0)) {
      setError("Decrease price cannot be less than 0");
      return;
    }

    const inNum = Number(increasePriceInput);
    if (priceStrategyInput === "increase" && increasePriceInput.trim() !== "" && (isNaN(inNum) || inNum < 0)) {
      setError("Increase price cannot be less than 0");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const dataToSave: Record<string, any> = {};
      const chosenSymbol = currentCurrencySymbol;

      const formatWithSymbol = (valStr: string) => {
        if (!valStr.trim()) return "";
        if (valStr.includes(chosenSymbol)) return valStr;
        return `${chosenSymbol}${valStr}`;
      };

      dataToSave[detectedPriceField] = basePriceInput.trim() !== "" ? formatWithSymbol(basePriceInput) : null;

      const statusKey = `${detectedPriceField}Status`;
      const deField = `${detectedPriceField}De`;
      const inField = `${detectedPriceField}In`;

      if (priceStrategyInput === "decrease") {
        dataToSave[statusKey] = "decrease";
        dataToSave[deField] = decreasePriceInput.trim() !== "" ? formatWithSymbol(decreasePriceInput) : null;
        dataToSave[inField] = deleteField();
      } else if (priceStrategyInput === "increase") {
        dataToSave[statusKey] = "increase";
        dataToSave[inField] = increasePriceInput.trim() !== "" ? formatWithSymbol(increasePriceInput) : null;
        dataToSave[deField] = deleteField();
      } else {
        dataToSave[statusKey] = "same";
        dataToSave[deField] = deleteField();
        dataToSave[inField] = deleteField();
      }

      let updatedCount = 0;

      if (userDb) {
        try {
          const pathRef = resolveUserPathReference(productPath, userDb);
          const docRef = pathRef.type === "collection" ? doc(pathRef.ref, product.id) : doc(userDb, productPath, product.id);
          await setDoc(docRef, dataToSave, { merge: true });
          updatedCount++;
        } catch (e) {
          console.warn("Update price userDb warning:", e);
        }
      }

      if (currentUsername && rawProjectId) {
        try {
          const adminDocRef = doc(db, "users", currentUsername, "projects", rawProjectId, "db_collections", productPath, "docs", product.id);
          await setDoc(adminDocRef, dataToSave, { merge: true });
          updatedCount++;
        } catch (e) {
          console.warn("Update price admin db warning:", e);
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
      console.error("Error updating price:", err);
      setError(formatFirestoreError(err, "Failed to update product price."));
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
        onClick={requestClose}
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
          <form onSubmit={handleSavePrice} className="space-y-4 flex flex-col justify-between h-full">
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">
                    Price Management
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Manage price for {productName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={requestClose}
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

              {/* Error message */}
              {error && (
                <div className="p-3 bg-red-950/80 border border-red-800/80 rounded-lg text-red-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              {checkingDb ? (
                <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-lg space-y-3 animate-pulse">
                  <div className="w-full h-4 bg-zinc-800/60 rounded"></div>
                  <div className="w-3/4 h-3 bg-zinc-800/40 rounded"></div>
                </div>
              ) : !hasPriceField ? (
                <div className="p-4 bg-red-950/40 border border-red-500/40 rounded-lg space-y-2 text-red-300">
                  <p className="text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>Price Field Unavailable</span>
                  </p>
                  <p className="text-xs text-zinc-300">
                    No price field (such as <code className="text-red-300 font-mono">price</code> or <code className="text-red-300 font-mono">cost</code>) was found in this product&apos;s database document. Please add a price field to your database schema to enable price management.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 pt-1">
                  {/* Currency Selection */}
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-zinc-300">
                      Currency
                    </label>
                    <CurrencySelect
                      value={currencyInput}
                      options={WORLD_CURRENCIES}
                      onChange={(code) => setCurrencyInput(code)}
                      disabled={saving}
                    />
                  </div>

                  {/* Base Price */}
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-zinc-300">
                      Base {formatFieldName(detectedPriceField)}
                    </label>
                    <div className="relative flex items-center">
                      <span className="absolute left-3.5 text-zinc-400 select-none font-mono text-xs">
                        {currentCurrencySymbol}
                      </span>
                      <input
                        type="text"
                        value={basePriceInput}
                        onChange={(e) => setBasePriceInput(e.target.value)}
                        disabled={saving}
                        placeholder="0.00"
                        className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-blue-500 transition-colors placeholder:text-zinc-600 disabled:opacity-50"
                      />
                    </div>
                  </div>

                  {/* Price Strategy */}
                  <div className="space-y-2 pt-2 border-t border-zinc-800">
                    <label className="block text-xs font-medium text-zinc-300">
                      Price Adjustment Strategy
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setPriceStrategyInput("same")}
                        disabled={saving}
                        className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
                          priceStrategyInput === "same"
                            ? "bg-blue-600 text-white border-blue-500"
                            : "bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-700 hover:text-white"
                        }`}
                      >
                        Standard
                      </button>
                      <button
                        type="button"
                        onClick={() => setPriceStrategyInput("decrease")}
                        disabled={saving}
                        className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer border flex items-center justify-center gap-1.5 ${
                          priceStrategyInput === "decrease"
                            ? "bg-amber-600 text-white border-amber-500"
                            : "bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-700 hover:text-white"
                        }`}
                      >
                        <TrendingDown className="w-3.5 h-3.5" />
                        <span>Decrease</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPriceStrategyInput("increase")}
                        disabled={saving}
                        className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer border flex items-center justify-center gap-1.5 ${
                          priceStrategyInput === "increase"
                            ? "bg-emerald-600 text-white border-emerald-500"
                            : "bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-700 hover:text-white"
                        }`}
                      >
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>Increase</span>
                      </button>
                    </div>
                  </div>

                  {/* Decrease Inputs */}
                  {priceStrategyInput === "decrease" && (
                    <div className="space-y-3 p-3 bg-zinc-950/80 border border-zinc-800 rounded-lg animate-in fade-in zoom-in-95 duration-200">
                      <label className="block text-xs font-medium text-amber-400 flex items-center gap-1.5">
                        <TrendingDown className="w-4 h-4" />
                        <span>Price Decrease Value</span>
                      </label>
                      <div className="relative flex items-center">
                        <span className="absolute left-3.5 text-zinc-400 select-none font-mono text-xs">
                          {currentCurrencySymbol}
                        </span>
                        <input
                          type="text"
                          value={decreasePriceInput}
                          onChange={(e) => setDecreasePriceInput(e.target.value)}
                          disabled={saving}
                          placeholder="e.g. 50 or 10%"
                          className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-amber-500 transition-colors placeholder:text-zinc-600"
                        />
                      </div>
                    </div>
                  )}

                  {/* Increase Inputs */}
                  {priceStrategyInput === "increase" && (
                    <div className="space-y-3 p-3 bg-zinc-950/80 border border-zinc-800 rounded-lg animate-in fade-in zoom-in-95 duration-200">
                      <label className="block text-xs font-medium text-emerald-400 flex items-center gap-1.5">
                        <TrendingUp className="w-4 h-4" />
                        <span>Price Increase Value</span>
                      </label>
                      <div className="relative flex items-center">
                        <span className="absolute left-3.5 text-zinc-400 select-none font-mono text-xs">
                          {currentCurrencySymbol}
                        </span>
                        <input
                          type="text"
                          value={increasePriceInput}
                          onChange={(e) => setIncreasePriceInput(e.target.value)}
                          disabled={saving}
                          placeholder="e.g. 20 or 5%"
                          className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-emerald-500 transition-colors placeholder:text-zinc-600"
                        />
                      </div>
                    </div>
                  )}

                  {/* Live Calculation Preview */}
                  {basePriceInput.trim() !== "" && !isNaN(Number(basePriceInput)) && (
                    <div className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg space-y-1.5 text-xs font-mono">
                      <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">Live Price Preview</span>
                      <div className="flex items-center justify-between text-zinc-300">
                        <span>Base: {currentCurrencySymbol}{basePriceInput}</span>
                        <span>Strategy: <strong className="text-white uppercase">{priceStrategyInput}</strong></span>
                      </div>
                      {(() => {
                        const base = Number(basePriceInput) || 0;
                        if (priceStrategyInput === "decrease" && decreasePriceInput.trim() !== "") {
                          const dStr = decreasePriceInput.trim();
                          let diff = 0;
                          let pct = 0;
                          if (dStr.endsWith("%")) {
                            pct = Number(dStr.replace("%", "")) || 0;
                            diff = (base * pct) / 100;
                          } else {
                            diff = Number(dStr) || 0;
                            pct = base > 0 ? Number(((diff / base) * 100).toFixed(1)) : 0;
                          }
                          const finalPrice = Math.max(0, base - diff);
                          return (
                            <div className="flex items-center justify-between pt-1 border-t border-zinc-800 text-amber-400 font-bold">
                              <span>Final Sale: {currentCurrencySymbol}{finalPrice.toFixed(2)}</span>
                              <span className="flex items-center gap-1.5">
                                <span className="bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded text-xs font-mono">-{pct}% OFF</span>
                                <span className="text-[11px] text-amber-400">-{currentCurrencySymbol}{diff}</span>
                              </span>
                            </div>
                          );
                        }
                        if (priceStrategyInput === "increase" && increasePriceInput.trim() !== "") {
                          const iStr = increasePriceInput.trim();
                          let diff = 0;
                          let pct = 0;
                          if (iStr.endsWith("%")) {
                            pct = Number(iStr.replace("%", "")) || 0;
                            diff = (base * pct) / 100;
                          } else {
                            diff = Number(iStr) || 0;
                            pct = base > 0 ? Number(((diff / base) * 100).toFixed(1)) : 0;
                          }
                          const finalPrice = base + diff;
                          return (
                            <div className="flex items-center justify-between pt-1 border-t border-zinc-800 text-emerald-400 font-bold">
                              <span>Final Sale: {currentCurrencySymbol}{finalPrice.toFixed(2)}</span>
                              <span className="flex items-center gap-1.5">
                                <span className="bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded text-xs font-mono">+{pct}% UP</span>
                                <span className="text-[11px] text-emerald-400">+{currentCurrencySymbol}{diff}</span>
                              </span>
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800 mt-4">
              <button
                type="submit"
                disabled={saving || checkingDb || !hasPriceField || !canSave}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors shadow-sm ${
                  saving || checkingDb || !hasPriceField || !canSave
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
                    <Save className={`w-4 h-4 ${!canSave ? "text-zinc-500" : "text-[#E0E0E0] hover:text-[#FFFFFF]"}`} />
                    <span>Save Price</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Unsaved Changes Discard Confirmation Modal */}
      {showDiscardModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-zinc-700 rounded-xl p-5 max-w-sm w-full shadow-2xl space-y-4 text-white">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <h4 className="text-sm font-bold">Unsaved Changes</h4>
                <p className="text-xs text-zinc-400">You have made changes that are not saved.</p>
              </div>
            </div>
            <p className="text-xs text-zinc-300">
              Are you sure you want to close? All unsaved modifications will be lost.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => setShowDiscardModal(false)}
                className="px-3.5 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardModal(false);
                  onClose();
                }}
                className="px-3.5 py-1.5 rounded-md bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Discard Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

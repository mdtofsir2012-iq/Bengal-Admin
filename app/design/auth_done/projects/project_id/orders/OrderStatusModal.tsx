"use client";

import React, { useEffect, useState, useRef, useMemo } from "react";
import { X, Save, AlertCircle, ShoppingCart } from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import {
  OrderDataRow,
  detectImageUrl,
  formatImageUrl,
  isVideoUrl,
  formatFirestoreError,
  checkOrderStatusCapability,
  COMMON_ORDER_STATUSES,
} from "@/lib/controllers/orders";
import { resolveOrderPathReference } from "@/lib/controllers/orders/fetchOrderData";

interface OrderStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: OrderDataRow | null;
  orderPath: string;
  onUpdated: (updatedOrder: OrderDataRow) => void;
  userDb?: any;
  currentUsername?: string;
  rawProjectId?: string;
  onViewPhoto?: (url: string, order?: any) => void;
}

function OrderStatusSelect({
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
        <span className="truncate">{selectedOption ? selectedOption.label : String(value ?? "Pending")}</span>
        <svg className={`w-4 h-4 text-zinc-400 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 z-[9999] bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl max-h-[185px] overflow-hidden font-mono text-xs flex flex-col transition-all duration-200 ease-out transform origin-top animate-in fade-in zoom-in-95">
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

export default function OrderStatusModal({
  isOpen,
  onClose,
  order,
  orderPath,
  onUpdated,
  userDb,
  currentUsername,
  rawProjectId,
  onViewPhoto,
}: OrderStatusModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checkingDb, setCheckingDb] = useState(true);
  const [hasStatusField, setHasStatusField] = useState(true);
  const [detectedStatusField, setDetectedStatusField] = useState<string>("orderStatus");
  const [selectedStatusInput, setSelectedStatusInput] = useState<string>("Pending");
  const [initialStatusInput, setInitialStatusInput] = useState<string>("Pending");
  const [customStatusInput, setCustomStatusInput] = useState<string>("");
  const [rawDocData, setRawDocData] = useState<Record<string, any>>({});
  const [error, setError] = useState("");

  const statusOptions = useMemo(() => [
    ...COMMON_ORDER_STATUSES.map((s) => ({ label: s.label, value: s.value })),
    { label: "Custom Status...", value: "custom" },
  ], []);

  useEffect(() => {
    let isMounted = true;
    if (isOpen && order) {
      setShow(true);
      setError("");
      setCheckingDb(true);

      const verifyDatabaseDoc = async () => {
        try {
          let rawData: Record<string, any> = { ...order };
          let verifiedFromLiveDb = false;

          if (userDb) {
            try {
              const pathRef = resolveOrderPathReference(orderPath, userDb);
              const docRef = pathRef.type === "collection" ? doc(pathRef.ref, order.id) : doc(userDb, orderPath, order.id);
              const docSnap = await getDoc(docRef);
              if (docSnap.exists()) {
                rawData = { id: order.id, ...(docSnap.data() || {}) };
                verifiedFromLiveDb = true;
              }
            } catch (e) {
              console.warn("Verify userDb order warning:", e);
            }
          }

          if (!verifiedFromLiveDb && currentUsername && rawProjectId) {
            try {
              const adminDocRef = doc(db, "users", currentUsername, "projects", rawProjectId, "db_collections", orderPath, "docs", order.id);
              const adminSnap = await getDoc(adminDocRef);
              if (adminSnap.exists()) {
                rawData = { ...rawData, ...(adminSnap.data() || {}) };
              }
            } catch (e) {
              console.warn("Verify admin db order warning:", e);
            }
          }

          if (isMounted) {
            setRawDocData(rawData);
            const check = checkOrderStatusCapability(rawData);
            setHasStatusField(check.hasStatusField);
            const field = check.detectedField || "orderStatus";
            setDetectedStatusField(field);

            const val = field && rawData[field] !== undefined ? rawData[field] : "Pending";
            const currentStr = String(val).trim();

            const matchedCommon = COMMON_ORDER_STATUSES.find(
              (s) => s.value.toLowerCase() === currentStr.toLowerCase()
            );

            if (matchedCommon) {
              setSelectedStatusInput(matchedCommon.value);
              setInitialStatusInput(matchedCommon.value);
              setCustomStatusInput("");
            } else if (currentStr) {
              setSelectedStatusInput("custom");
              setInitialStatusInput("custom");
              setCustomStatusInput(currentStr);
            } else {
              setSelectedStatusInput("Pending");
              setInitialStatusInput("Pending");
              setCustomStatusInput("");
            }

            setCheckingDb(false);
          }
        } catch (err: any) {
          console.error("Error verifying database document for order status fields:", err);
          if (isMounted) {
            setHasStatusField(false);
            setDetectedStatusField("orderStatus");
            setSelectedStatusInput("Pending");
            setInitialStatusInput("Pending");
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
  }, [isOpen, order, orderPath, userDb, currentUsername, rawProjectId]);

  if (!show || !order) return null;

  const orderTitle =
    rawDocData.orderNumber ||
    rawDocData.orderNo ||
    rawDocData.orderId ||
    rawDocData.customerName ||
    rawDocData.customer_name ||
    rawDocData.name ||
    order?.id ||
    "Order";

  const photoURL = detectImageUrl(rawDocData) || detectImageUrl(order) || "";

  const finalValToSave = selectedStatusInput === "custom" ? customStatusInput.trim() : selectedStatusInput;
  const hasChanges =
    selectedStatusInput === "custom"
      ? customStatusInput.trim() !== ""
      : selectedStatusInput !== initialStatusInput;

  const handleSaveStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasChanges || !finalValToSave) return;

    setSaving(true);
    setError("");

    try {
      const dataToSave = { [detectedStatusField]: finalValToSave };
      let updatedCount = 0;

      if (userDb) {
        try {
          const pathRef = resolveOrderPathReference(orderPath, userDb);
          const docRef = pathRef.type === "collection" ? doc(pathRef.ref, order.id) : doc(userDb, orderPath, order.id);
          await setDoc(docRef, dataToSave, { merge: true });
          updatedCount++;
        } catch (e) {
          console.warn("Update status userDb warning:", e);
        }
      }

      if (currentUsername && rawProjectId) {
        try {
          const adminDocRef = doc(db, "users", currentUsername, "projects", rawProjectId, "db_collections", orderPath, "docs", order.id);
          await setDoc(adminDocRef, dataToSave, { merge: true });
          updatedCount++;
        } catch (e) {
          console.warn("Update status admin db warning:", e);
        }
      }

      if (updatedCount === 0) {
        const docRef = doc(db, orderPath, order.id);
        await setDoc(docRef, dataToSave, { merge: true });
      }

      const updatedOrder = { ...order, [detectedStatusField]: finalValToSave };
      onUpdated(updatedOrder);
      onClose();
    } catch (err: any) {
      console.error("Error updating order status:", err);
      setError(formatFirestoreError(err, "Failed to update order status."));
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
          <form onSubmit={handleSaveStatus} className="space-y-4 flex flex-col justify-between h-full">
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">
                    Order Status
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Manage order status for {orderTitle}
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

              {/* Order Summary */}
              <div className="flex items-center gap-3 p-3 bg-zinc-950/80 border border-zinc-800 rounded-lg">
                {photoURL ? (
                  isVideoUrl(photoURL) ? (
                    <div
                      className="w-10 h-10 rounded-full overflow-hidden border border-zinc-700 cursor-pointer hover:opacity-95 transition-opacity relative group"
                      title="Click to view full screen"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewPhoto?.(photoURL, order);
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
                      src={formatImageUrl(photoURL, 400)}
                      alt={String(orderTitle || "Order")}
                      title="Click to view full screen"
                      className="w-10 h-10 rounded-full object-cover border border-zinc-700 cursor-pointer hover:opacity-95 transition-opacity"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewPhoto?.(photoURL, order);
                      }}
                    />
                  )
                ) : (
                  <div className="w-10 h-10 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-white text-xs font-bold select-none">
                    <ShoppingCart className="w-5 h-5 text-zinc-400" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs sm:text-sm font-bold text-white truncate">{orderTitle}</h4>
                  <p className="text-[10px] font-mono text-zinc-600 mt-0.5">ID: {order.id}</p>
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
              ) : !hasStatusField ? (
                <div className="p-4 bg-red-950/40 border border-red-500/40 rounded-lg space-y-2 text-red-300">
                  <p className="text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>Order Status Feature Unavailable</span>
                  </p>
                  <p className="text-xs text-zinc-300">
                    No status field (such as <code className="text-red-300 font-mono">orderStatus</code>, <code className="text-red-300 font-mono">status</code>, <code className="text-red-300 font-mono">state</code>, etc.) was found in this order&apos;s database document. Please add a status field to your database schema to enable order status management.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 pt-2">
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-zinc-300">
                      Order Status
                    </label>
                    <OrderStatusSelect
                      value={selectedStatusInput}
                      options={statusOptions}
                      onChange={(val) => setSelectedStatusInput(val)}
                      disabled={saving}
                    />
                  </div>

                  {selectedStatusInput === "custom" && (
                    <div className="space-y-1.5 pt-1">
                      <label className="block text-xs font-medium text-zinc-300">
                        Custom Status Text
                      </label>
                      <input
                        type="text"
                        value={customStatusInput}
                        onChange={(e) => setCustomStatusInput(e.target.value)}
                        placeholder="e.g. Processing Payment, Out for Pickup"
                        disabled={saving}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-blue-500 transition-colors placeholder:text-zinc-700"
                        autoFocus
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800 mt-4">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-3.5 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || checkingDb || !hasStatusField || !hasChanges}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors shadow-sm ${
                  saving || checkingDb || !hasStatusField || !hasChanges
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

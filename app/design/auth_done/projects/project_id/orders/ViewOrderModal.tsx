"use client";

import React, { useEffect, useState, useMemo } from "react";
import { X, ShoppingCart } from "lucide-react";
import { OrderDataRow, detectImageUrl, formatImageUrl, isVideoUrl } from "@/lib/controllers/orders";

interface ViewOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: OrderDataRow | null;
  allColumns?: string[];
  onViewPhoto?: (url: string, order?: any) => void;
}

export default function ViewOrderModal({
  isOpen,
  onClose,
  order,
  allColumns = [],
  onViewPhoto,
}: ViewOrderModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen) {
      setShow(true);
      setLoading(true);
      const loadTimer = setTimeout(() => setLoading(false), 200);
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";

      const timer = setTimeout(() => setAnimateIn(true), 20);
      return () => {
        clearTimeout(timer);
        clearTimeout(loadTimer);
      };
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

  const allKeys = useMemo(() => {
    if (!order) return [];
    const set = new Set<string>();
    allColumns.forEach((c) => {
      if (c !== "id" && c !== "_id" && c !== "__v") set.add(c);
    });
    Object.keys(order).forEach((k) => {
      if (k !== "id" && k !== "_id" && k !== "__v") set.add(k);
    });
    return Array.from(set);
  }, [order, allColumns]);

  if (!show || !order) return null;

  const title =
    order.orderNumber ||
    order.orderNo ||
    order.orderId ||
    order.customerName ||
    order.customer_name ||
    order.name ||
    order.id ||
    "Order";

  const orderId = order.id || "";
  const detectedImg = detectImageUrl(order);

  const formatFieldValue = (key: string, val: any) => {
    if (val === null || val === undefined || val === "") return "N/A";
    if (typeof val === "boolean") return val ? "true" : "false";

    if (typeof val === "object") {
      if (typeof val.toDate === "function") {
        try {
          return val.toDate().toLocaleString();
        } catch {}
      }
      if (typeof val.seconds === "number") {
        try {
          return new Date(val.seconds * 1000).toLocaleString();
        } catch {}
      }
      if (val._seconds !== undefined) {
        try {
          return new Date(val._seconds * 1000).toLocaleString();
        } catch {}
      }
      return JSON.stringify(val);
    }

    if (typeof val === "number") {
      if (val > 1000000000 && val < 3000000000000) {
        try {
          const millis = val < 10000000000 ? val * 1000 : val;
          return new Date(millis).toLocaleString();
        } catch {}
      }
      return String(val);
    }

    if (typeof val === "string") {
      if ((val.includes("-") || val.includes("T")) && !isNaN(Date.parse(val))) {
        try {
          return new Date(val).toLocaleString();
        } catch {}
      }
      return val;
    }

    return String(val);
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
        className={`relative w-[92%] max-w-md sm:max-w-2xl md:max-w-3xl bg-zinc-900 border border-zinc-700/80 rounded-xl p-5 sm:p-6 shadow-2xl shadow-black/95 space-y-5 text-white transform transition-transform duration-300 ease-out max-h-[85vh] overflow-y-auto ${
          animateIn ? "scale-100 translate-y-0" : "scale-95 translate-y-4"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">Order Details</h3>
            <p className="text-xs text-zinc-400">Complete information for {title}</p>
          </div>
          <button
            onClick={onClose}
            className="px-2.5 py-1.5 rounded-md text-zinc-400 hover:text-white transition-colors hover:bg-zinc-800 flex items-center justify-center cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Order Header Summary Card */}
        {loading ? (
          <div className="p-4 bg-zinc-950/80 border border-zinc-800 rounded-lg space-y-3 animate-pulse">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-zinc-800/80 rounded-lg"></div>
              <div className="space-y-2 flex-1">
                <div className="w-36 h-5 bg-zinc-800/60 rounded"></div>
                <div className="w-24 h-3 bg-zinc-800/40 rounded"></div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 bg-zinc-950/80 border border-zinc-800 rounded-lg">
            {detectedImg ? (
              isVideoUrl(detectedImg) ? (
                <div
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border-2 border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity relative group shrink-0"
                  title="Click to view full screen"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewPhoto?.(detectedImg, order);
                  }}
                >
                  <video
                    src={detectedImg}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-cover pointer-events-none"
                  />
                </div>
              ) : (
                <img
                  src={formatImageUrl(detectedImg, 400)}
                  alt={title}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border-2 border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewPhoto?.(detectedImg, order);
                  }}
                  title="Click to view full screen"
                />
              )
            ) : (
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-zinc-800 border-2 border-zinc-700 flex items-center justify-center text-zinc-400 shrink-0">
                <ShoppingCart className="w-8 h-8" />
              </div>
            )}
            <div className="text-center sm:text-left space-y-1 flex-1">
              <h4 className="text-base sm:text-lg font-extrabold text-white">{title}</h4>
              <p className="text-xs font-mono text-zinc-400">ID: {orderId}</p>
            </div>
          </div>
        )}

        {/* Dynamic Order Fields */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-pulse">
            <div className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg h-16 bg-zinc-800/20"></div>
            <div className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg h-16 bg-zinc-800/20"></div>
            <div className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg h-16 bg-zinc-800/20"></div>
            <div className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg h-16 bg-zinc-800/20"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
            {allKeys.map((k) => {
              const val = order[k];
              const cellImg = typeof val === "string" ? detectImageUrl(val) : null;

              return (
                <div key={k} className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg space-y-1.5">
                  <span className="text-zinc-400 font-semibold uppercase tracking-wider text-[10px]">{k}</span>
                  {cellImg ? (
                    <div className="pt-1">
                      {isVideoUrl(cellImg) ? (
                        <div
                          className="w-24 h-20 rounded-lg overflow-hidden border border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity relative group"
                          title="Click to view full screen"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewPhoto?.(cellImg, order);
                          }}
                        >
                          <video
                            src={cellImg}
                            autoPlay
                            loop
                            muted
                            playsInline
                            className="w-full h-full object-cover pointer-events-none"
                          />
                        </div>
                      ) : (
                        <img
                          src={formatImageUrl(cellImg, 400)}
                          alt={k}
                          className="w-24 h-20 rounded-lg object-cover border border-zinc-700 cursor-pointer hover:opacity-90 transition-opacity"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewPhoto?.(cellImg, order);
                          }}
                          title="Click to view full screen"
                        />
                      )}
                    </div>
                  ) : (
                    <p className="text-zinc-200 font-medium break-all">
                      {formatFieldValue(k, val)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

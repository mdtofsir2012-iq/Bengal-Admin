"use client";

import React, { useEffect, useState, useMemo } from "react";
import { X, Package, Download, Film } from "lucide-react";
import { ProductDataRow, getProductImageUrl, detectImageUrl, isVideoUrl, isDownloadLinkField, isVideoField, detectVideoUrl } from "@/lib/controllers/products";

interface ViewProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: ProductDataRow | null;
  allColumns?: string[];
  onViewPhoto?: (url: string, product?: any) => void;
  onWatchVideo?: (product: any, url: string) => void;
}

export default function ViewProductModal({
  isOpen,
  onClose,
  product,
  allColumns = [],
  onViewPhoto,
  onWatchVideo,
}: ViewProductModalProps) {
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
    if (!product) return [];
    const set = new Set<string>();
    allColumns.forEach((c) => {
      if (c !== "id") set.add(c);
    });
    Object.keys(product).forEach((k) => {
      if (k !== "id") set.add(k);
    });
    return Array.from(set);
  }, [product, allColumns]);

  if (!show || !product) return null;

  const name =
    product.name ||
    product.title ||
    product.productName ||
    product.label ||
    "Product";
  const productId = product.id || "";
  const productImage = getProductImageUrl(product) || detectImageUrl(product) || "";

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
      const isDateField = /date|time|created|updated|timestamp|at$/i.test(key);
      if (isDateField && val > 1000000000 && val < 3000000000000) {
        try {
          const millis = val < 10000000000 ? val * 1000 : val;
          return new Date(millis).toLocaleString();
        } catch {}
      }
      return String(val);
    }

    if (typeof val === "string") {
      const isDateField = /date|time|created|updated|timestamp|at$/i.test(key);
      if (isDateField && /^\d{4}-\d{2}-\d{2}/.test(val.trim())) {
        try {
          const d = new Date(val);
          if (!isNaN(d.getTime())) return d.toLocaleString();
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
            <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">Product Details</h3>
            <p className="text-xs text-zinc-400">Complete information for {name}</p>
          </div>
          <button
            onClick={onClose}
            className="px-2.5 py-1.5 rounded-md text-zinc-400 hover:text-white transition-colors hover:bg-zinc-800 flex items-center justify-center cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Product Header Card */}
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
            {productImage ? (
              isVideoUrl(productImage) ? (
                <div
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border-2 border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity relative group shrink-0"
                  title="Click to view full screen"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewPhoto?.(productImage, product);
                  }}
                >
                  <video
                    src={productImage}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-cover pointer-events-none"
                  />
                </div>
              ) : (
                <img
                  src={productImage}
                  alt={name}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border-2 border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewPhoto?.(productImage, product);
                  }}
                  title="Click to view full screen"
                />
              )
            ) : (
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-zinc-800 border-2 border-zinc-700 flex items-center justify-center text-zinc-400 shrink-0">
                <Package className="w-8 h-8" />
              </div>
            )}
            <div className="text-center sm:text-left space-y-1 flex-1">
              <h4 className="text-base sm:text-lg font-extrabold text-white">{name}</h4>
              <p className="text-xs font-mono text-zinc-400">ID: {productId}</p>
            </div>
          </div>
        )}

        {/* Dynamic Product Fields */}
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
              const val = product[k];
              const isDownload = isDownloadLinkField(k);
              const isVideoCol = isVideoField(k);
              const detectedVideo = isVideoCol && val ? detectVideoUrl(val) || (typeof val === "string" && val.trim() ? val : null) : null;
              const detectedImg = !isDownload && !detectedVideo && typeof val === "string" ? detectImageUrl(val) || (val.startsWith("http") || val.startsWith("data:") || val.startsWith("/") ? val : null) : null;

              return (
                <div key={k} className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg space-y-1.5">
                  <span className="text-zinc-400 font-semibold uppercase tracking-wider text-[10px]">{k}</span>
                  {isDownload ? (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (val && typeof val === "string" && (val.startsWith("http") || val.startsWith("/"))) {
                            window.open(val, "_blank");
                          } else {
                            alert(val ? `Download value: ${val}` : "No download link provided.");
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-xs font-sans font-semibold transition-colors shadow-sm cursor-pointer"
                        title={val ? `Download from ${val}` : "Download"}
                      >
                        <Download className="w-4 h-4" />
                        <span>{val ? "Download" : "No Link"}</span>
                      </button>
                    </div>
                  ) : detectedVideo ? (
                    <div className="pt-1">
                      <div
                        className="w-24 h-20 rounded-lg overflow-hidden border border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity relative group bg-black/40 flex items-center justify-center"
                        title="Click to play preview video"
                        onClick={(e) => {
                          e.stopPropagation();
                          onWatchVideo?.(product, detectedVideo);
                        }}
                      >
                        {isVideoUrl(detectedVideo) ? (
                          <video
                            src={detectedVideo}
                            autoPlay
                            loop
                            muted
                            playsInline
                            className="w-full h-full object-cover pointer-events-none"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-blue-400 gap-1">
                            <Film className="w-6 h-6" />
                            <span className="text-[9px] font-sans text-zinc-300">Play Video</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : detectedImg ? (
                    <div className="pt-1">
                      {isVideoUrl(detectedImg) ? (
                        <div
                          className="w-24 h-20 rounded-lg overflow-hidden border border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity relative group"
                          title="Click to view full screen"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewPhoto?.(detectedImg, product);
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
                          src={detectedImg}
                          alt={k}
                          className="w-24 h-20 rounded-lg object-cover border border-zinc-700 cursor-pointer hover:opacity-90 transition-opacity"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewPhoto?.(detectedImg, product);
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

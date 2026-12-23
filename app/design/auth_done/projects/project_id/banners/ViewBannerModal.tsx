"use client";

import React, { useEffect, useState, useMemo } from "react";
import { X, Image as ImageIcon, ExternalLink, PlayCircle, Check, Copy, Download, Clock } from "lucide-react";
import {
  BannerDataRow,
  findHeaderBannerImage,
  detectImageUrl,
  isBannerLinkField,
  isBannerAutoDeleteField,
  parseAutoDeleteExpiry,
  formatRemainingTime,
  isValidImageUrl,
  isVideoUrl,
  detectBannerName,
  detectBannerDescription,
  detectBannerCategory,
  detectBannerAutoDelete,
} from "@/lib/controllers/banners";

interface ViewBannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  banner: BannerDataRow | null;
  allColumns?: string[];
  onViewPhoto?: (url: string, banner?: any) => void;
}

export default function ViewBannerModal({
  isOpen,
  onClose,
  banner,
  allColumns = [],
  onViewPhoto,
}: ViewBannerModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [copiedField, setCopiedField] = useState<string | null>(null);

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
    if (!banner) return [];
    const set = new Set<string>();
    allColumns.forEach((c) => {
      if (c !== "id") set.add(c);
    });
    Object.keys(banner).forEach((k) => {
      if (k !== "id") set.add(k);
    });
    return Array.from(set);
  }, [banner, allColumns]);

  if (!show || !banner) return null;

  const name = detectBannerName(banner) || "Banner";
  const bannerDescription = detectBannerDescription(banner);
  const bannerCategory = detectBannerCategory(banner);
  const autoDeleteValue = detectBannerAutoDelete(banner);
  const bannerId = banner.id || "";

  const bannerImage = findHeaderBannerImage(banner);

  const autoDeleteExpiry = autoDeleteValue !== null ? parseAutoDeleteExpiry(autoDeleteValue, banner.createdAt) : null;
  const autoDeleteRemaining = autoDeleteExpiry ? formatRemainingTime(autoDeleteExpiry) : null;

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
            <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">Banner Details</h3>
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

        {/* Banner Header Card */}
        {loading ? (
          <div className="p-4 bg-zinc-950/80 border border-zinc-800 rounded-lg space-y-3 animate-pulse">
            <div className="flex items-center gap-4">
              <div className="w-16 h-14 bg-zinc-800/80 rounded-lg"></div>
              <div className="space-y-2 flex-1">
                <div className="w-36 h-5 bg-zinc-800/60 rounded"></div>
                <div className="w-24 h-3 bg-zinc-800/40 rounded"></div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 bg-zinc-950/80 border border-zinc-800 rounded-lg">
            {bannerImage ? (
              <img
                src={bannerImage}
                alt={name}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border-2 border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity shrink-0"
                onClick={(e) => {
                  e.stopPropagation();
                  onViewPhoto?.(bannerImage, banner);
                }}
                title="Click to view full screen"
              />
            ) : (
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-zinc-800 border-2 border-zinc-700 flex items-center justify-center text-zinc-400 shrink-0">
                <ImageIcon className="w-8 h-8" />
              </div>
            )}
            <div className="text-center sm:text-left space-y-1 flex-1">
              <h4 className="text-base sm:text-lg font-extrabold text-white">{name}</h4>
              <p className="text-xs font-mono text-zinc-400">ID: {bannerId}</p>
            </div>
          </div>
        )}



        {/* Dynamic Banner Fields */}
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
              const val = banner[k];



              // 1. LINK FIELD
              const isLinkField = isBannerLinkField(k);
              if (isLinkField && typeof val === "string" && val.trim()) {
                const cleanUrl = val.trim();
                return (
                  <div key={k} className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg space-y-1.5">
                    <span className="text-zinc-400 font-semibold uppercase tracking-wider text-[10px]">{k}</span>
                    <div className="pt-1 flex flex-wrap items-center gap-1.5">
                      <a
                        href={cleanUrl.startsWith("/") || cleanUrl.startsWith("http") ? cleanUrl : `https://${cleanUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white font-mono text-xs transition-colors max-w-full truncate"
                        title="Open link in new tab"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                        <span className="truncate">{cleanUrl.length > 24 ? `${cleanUrl.slice(0, 22)}...` : cleanUrl}</span>
                      </a>

                      {(isValidImageUrl(cleanUrl) || isVideoUrl(cleanUrl) || detectImageUrl(cleanUrl)) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewPhoto?.(cleanUrl, banner);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-sans transition-colors cursor-pointer"
                          title="Open in Player / Media Viewer"
                        >
                          <PlayCircle className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                          <span>Player</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigator.clipboard.writeText(cleanUrl);
                          setCopiedField(k);
                          setTimeout(() => setCopiedField(null), 1500);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-sans transition-colors cursor-pointer"
                        title="Copy link to clipboard"
                      >
                        {copiedField === k ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                            <span className="text-zinc-300">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              }

              // 2. AUTO DELETE FIELD
              const isAutoDelete = isBannerAutoDeleteField(k);
              if (isAutoDelete && val !== null && val !== undefined && val !== "") {
                const expiryMs = parseAutoDeleteExpiry(val, banner.createdAt);
                if (expiryMs) {
                  const { text } = formatRemainingTime(expiryMs);
                  return (
                    <div key={k} className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg space-y-1.5">
                      <span className="text-zinc-400 font-semibold uppercase tracking-wider text-[10px]">{k}</span>
                      <div className="pt-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-mono font-semibold">
                          <Clock className="w-3.5 h-3.5 shrink-0 animate-pulse text-amber-400" />
                          <span>{text}</span>
                        </span>
                      </div>
                    </div>
                  );
                }
              }

              // 3. IMAGE FIELD
              const cellImg = typeof val === "string" ? detectImageUrl(val) : null;
              if (cellImg) {
                return (
                  <div key={k} className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg space-y-1.5">
                    <span className="text-zinc-400 font-semibold uppercase tracking-wider text-[10px]">{k}</span>
                    <div className="pt-1">
                      <img
                        src={cellImg}
                        alt={k}
                        className="w-24 h-20 rounded-lg object-cover border border-zinc-700 cursor-pointer hover:opacity-90 transition-opacity shrink-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewPhoto?.(cellImg, banner);
                        }}
                        title="Click to view full screen"
                      />
                    </div>
                  </div>
                );
              }

              return (
                <div key={k} className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg space-y-1.5">
                  <span className="text-zinc-400 font-semibold uppercase tracking-wider text-[10px]">{k}</span>
                  <p className="text-zinc-200 font-medium break-all pt-1">
                    {formatFieldValue(k, val)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

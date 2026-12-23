"use client";

import React, { useEffect, useState, useRef, useMemo } from "react";
import { X, Save, AlertCircle, Power, Image as ImageIcon } from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { BannerDataRow, resolveBannerPathReference, formatFirestoreError, checkBannerStatusCapability, findHeaderBannerImage, detectImageUrl } from "@/lib/controllers/banners";

interface ToggleBannerStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  banner: BannerDataRow | null;
  bannerPath: string;
  onUpdated: (updatedBanner: BannerDataRow) => void;
  userDb?: any;
  currentUsername?: string;
  rawProjectId?: string;
  onViewPhoto?: (url: string, banner?: any) => void;
}

function CustomSelect({
  value,
  options,
  onChange,
  disabled,
  searchable = false,
}: {
  value: any;
  options: { label: string; value: any }[];
  onChange: (val: any) => void;
  disabled?: boolean;
  searchable?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    return options.filter((o) => String(o.label).toLowerCase().includes(search.toLowerCase()));
  }, [options, search]);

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
        className="w-full px-3.5 py-2.5 rounded-md bg-zinc-950 border border-zinc-800 text-white font-mono text-xs text-left flex items-center justify-between focus:outline-none focus:border-blue-500 transition-colors disabled:opacity-50 cursor-pointer"
      >
        <span className="truncate">{selectedOption ? selectedOption.label : String(value ?? "")}</span>
        <svg className={`w-4 h-4 text-zinc-400 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute bottom-full left-0 right-0 mb-1 z-50 bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl max-h-60 overflow-y-auto p-1 font-mono text-xs">
          {searchable && (
            <div className="p-2 border-b border-zinc-800 sticky top-0 bg-zinc-900 z-10">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="w-full px-2.5 py-1.5 rounded bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-blue-500 placeholder:text-zinc-600"
                autoFocus
              />
            </div>
          )}
          <div className="space-y-0.5 pt-1">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-2 text-zinc-500 text-center">No options found</div>
            ) : (
              filteredOptions.map((opt, index) => (
                <button
                  key={opt.value !== undefined && opt.value !== null ? String(opt.value) : `opt-${index}`}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                    setSearch("");
                  }}
                  className={`w-full text-left px-3 py-2 rounded transition-colors cursor-pointer ${
                    opt.value === value ? "bg-blue-600 text-white font-bold" : "text-zinc-300 hover:bg-zinc-800 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ToggleBannerStatusModal({
  isOpen,
  onClose,
  banner,
  bannerPath,
  onUpdated,
  userDb,
  currentUsername,
  rawProjectId,
  onViewPhoto,
}: ToggleBannerStatusModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checkingDb, setCheckingDb] = useState(true);
  const [hasStatusField, setHasStatusField] = useState(true);
  const [detectedField, setDetectedField] = useState<string>("isActive");
  const [isCurrentlyActive, setIsCurrentlyActive] = useState<boolean>(true);
  const [error, setError] = useState("");

  const statusOptions = useMemo(
    () => [
      { label: "Active", value: true },
      { label: "Inactive", value: false },
    ],
    []
  );

  useEffect(() => {
    let isMounted = true;
    if (isOpen && banner) {
      setShow(true);
      setError("");
      setCheckingDb(true);

      const fetchLatestBanner = async () => {
        try {
          let rawData: Record<string, any> = { ...banner };
          let verified = false;

          if (userDb) {
            try {
              const pathRef = resolveBannerPathReference(bannerPath, userDb);
              const docRef = pathRef.type === "collection" ? doc(pathRef.ref, banner.id) : doc(userDb, bannerPath, banner.id);
              const snap = await getDoc(docRef);
              if (snap.exists()) {
                rawData = { id: banner.id, ...(snap.data() || {}) };
                verified = true;
              }
            } catch (e) {
              console.warn("Verify userDb warning:", e);
            }
          }

          if (!verified && currentUsername && rawProjectId) {
            try {
              const adminRef = doc(db, "users", currentUsername, "projects", rawProjectId, "db_collections", bannerPath, "docs", banner.id);
              const adminSnap = await getDoc(adminRef);
              if (adminSnap.exists()) {
                rawData = { ...rawData, ...(adminSnap.data() || {}) };
              }
            } catch (e) {
              console.warn("Verify admin db warning:", e);
            }
          }

          if (isMounted) {
            const check = checkBannerStatusCapability(rawData);
            setHasStatusField(check.hasStatusField);
            const field = check.detectedField || "isActive";
            setDetectedField(field);

            const val = rawData[field] ?? true;
            let activeState = true;
            if (val !== undefined) {
              if (typeof val === "boolean") {
                activeState = val;
              } else if (typeof val === "string") {
                const lower = val.toLowerCase();
                if (lower === "inactive" || lower === "false" || lower === "unpublished" || lower === "disabled" || lower === "off") {
                  activeState = false;
                }
              } else if (typeof val === "number") {
                activeState = val !== 0;
              }
            }

            setIsCurrentlyActive(activeState);
            setCheckingDb(false);
          }
        } catch (err: any) {
          console.error("Error fetching banner status:", err);
          if (isMounted) {
            const check = checkBannerStatusCapability(banner);
            setHasStatusField(check.hasStatusField);
            setDetectedField(check.detectedField || "isActive");
            setIsCurrentlyActive(true);
            setCheckingDb(false);
          }
        }
      };

      fetchLatestBanner();
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";

      const timer = setTimeout(() => setAnimateIn(true), 20);
      return () => {
        clearTimeout(timer);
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
  }, [isOpen, banner, bannerPath, userDb, currentUsername, rawProjectId]);

  if (!show || !banner) return null;

  const name =
    banner.name ||
    banner.title ||
    banner.bannerName ||
    banner.heading ||
    banner.label ||
    "Banner";

  const bannerImage = findHeaderBannerImage(banner);

  const handleSave = async () => {
    if (!hasStatusField) return;
    setSaving(true);
    setError("");

    try {
      const updatePayload: Record<string, any> = {
        [detectedField]: isCurrentlyActive,
      };

      let updatedCount = 0;

      if (userDb) {
        try {
          const pathRef = resolveBannerPathReference(bannerPath, userDb);
          const docRef = pathRef.type === "collection" ? doc(pathRef.ref, banner.id) : doc(userDb, bannerPath, banner.id);
          await setDoc(docRef, updatePayload, { merge: true });
          updatedCount++;
        } catch (e) {
          console.warn("Update userDb status warning:", e);
        }
      }

      if (updatedCount === 0) {
        const defaultRef = doc(db, bannerPath, banner.id);
        await setDoc(defaultRef, updatePayload, { merge: true });
      }

      onUpdated({ id: banner.id, ...banner, ...updatePayload });
      onClose();
    } catch (err: any) {
      console.error("Error updating banner status:", err);
      setError(formatFirestoreError(err, "Failed to update banner status."));
    } finally {
      setSaving(false);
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
        className={`relative w-[92%] max-w-md sm:max-w-2xl md:max-w-3xl bg-zinc-900 border border-zinc-700/80 rounded-xl p-5 sm:p-6 shadow-2xl shadow-black/95 flex flex-col justify-between text-white transform transition-transform duration-300 ease-out max-h-[85vh] overflow-y-auto ${
          animateIn ? "scale-100 translate-y-0" : "scale-95 translate-y-4"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <div>
              <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">Toggle Banner Status</h3>
              <p className="text-xs text-zinc-400">Change active status for {name}</p>
            </div>
            <button
              onClick={onClose}
              disabled={saving}
              className="px-2.5 py-1.5 rounded-md text-zinc-400 hover:text-white transition-colors hover:bg-zinc-800 flex items-center justify-center cursor-pointer disabled:opacity-50"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Banner Summary */}
          <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 bg-zinc-950/80 border border-zinc-800 rounded-lg">
            {bannerImage ? (
              <img
                src={bannerImage}
                alt={String(name)}
                className="w-16 h-14 sm:w-20 sm:h-16 rounded-lg object-cover border border-zinc-700 shadow-md shrink-0"
              />
            ) : (
              <div className="w-16 h-14 sm:w-20 sm:h-16 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-400 shrink-0">
                <ImageIcon className="w-6 h-6" />
              </div>
            )}
            <div className="text-center sm:text-left min-w-0 flex-1">
              <h4 className="text-sm sm:text-base font-bold text-white truncate">{name}</h4>
              <p className="text-[11px] font-mono text-zinc-500 mt-0.5">ID: {banner.id}</p>
              {hasStatusField && <p className="text-[11px] font-mono text-blue-400 mt-1">Field: {detectedField}</p>}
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
            </div>
          ) : !hasStatusField ? (
            <div className="p-4 rounded-lg bg-amber-950/40 border border-amber-900/60 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs leading-relaxed text-zinc-300">
                <p className="font-bold text-amber-300">Status Field Not Found</p>
                <p>
                  No active or status field (e.g. <span className="font-mono text-white">isActive</span>, <span className="font-mono text-white">active</span>) was found in this banner document. Please edit the banner and add a status field to enable status toggling.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2 pt-1">
              <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
                Select Status ({detectedField})
              </label>
              <CustomSelect
                value={isCurrentlyActive}
                options={statusOptions}
                onChange={(val) => setIsCurrentlyActive(val)}
                disabled={saving}
                searchable={false}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800 mt-6">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-3.5 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
          >
            Cancel
          </button>
          {hasStatusField && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || checkingDb}
              className="flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium transition-colors bg-blue-600 hover:bg-blue-500 text-white cursor-pointer shadow-sm disabled:opacity-50"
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
                  <Power className="w-4 h-4" />
                  <span>Save Status</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

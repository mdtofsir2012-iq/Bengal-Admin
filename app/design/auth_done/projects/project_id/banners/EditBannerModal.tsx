"use client";

import React, { useEffect, useState, useRef, useMemo } from "react";
import { X, Save, AlertCircle, Image as ImageIcon } from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, setDoc } from "firebase/firestore";
import {
  BannerDataRow,
  resolveBannerPathReference,
  formatFirestoreError,
  findHeaderBannerImage,
  detectImageUrl,
  isBannerImageField,
  isBannerLinkField,
  isBannerAutoDeleteField,
  parseAutoDeleteExpiry,
} from "@/lib/controllers/banners";
import { YEARS, MONTHS, getDaysInMonth } from "@/lib/common/historicalCalendar";
import { HOURS, MINUTES, SECONDS } from "@/lib/common/timeRegistry";

interface EditBannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  banner: BannerDataRow | null;
  bannerPath: string;
  onUpdated: (updatedBanner: BannerDataRow) => void;
  userDb?: any;
  currentUsername?: string;
  rawProjectId?: string;
  allColumns?: string[];
  onViewPhoto?: (url: string, banner?: any) => void;
}

function CustomSelect({
  value,
  options,
  onChange,
  disabled,
  searchable = true,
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

  const selectedOption = options.find((o) => o.value === value);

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

export default function EditBannerModal({
  isOpen,
  onClose,
  banner,
  bannerPath,
  onUpdated,
  userDb,
  currentUsername,
  rawProjectId,
  allColumns = [],
  onViewPhoto,
}: EditBannerModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [initialData, setInitialData] = useState<Record<string, any>>({});
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showDiscardModal, setShowDiscardModal] = useState(false);

  const requestClose = () => {
    if (hasChanges && !saving) {
      setShowDiscardModal(true);
    } else {
      onClose();
    }
  };

  const allEditableKeys = useMemo(() => {
    const set = new Set<string>();
    allColumns.forEach((c) => {
      if (c !== "id" && c !== "_id" && c !== "__v") set.add(c);
    });
    if (banner) {
      Object.keys(banner).forEach((k) => {
        if (k !== "id" && k !== "_id" && k !== "__v") set.add(k);
      });
    }
    Object.keys(formData).forEach((k) => {
      if (k !== "id" && k !== "_id" && k !== "__v") set.add(k);
    });
    return Array.from(set);
  }, [formData, banner, allColumns]);

  const hasChanges = useMemo(() => {
    return JSON.stringify(formData) !== JSON.stringify(initialData);
  }, [formData, initialData]);

  useEffect(() => {
    if (isOpen && banner) {
      setShow(true);
      const cleanBanner = { ...banner };
      delete cleanBanner.id;
      delete cleanBanner._id;
      delete cleanBanner.__v;

      const merged: Record<string, any> = { ...cleanBanner };
      if (allColumns) {
        allColumns.forEach((col) => {
          if (col !== "id" && col !== "_id" && col !== "__v" && merged[col] === undefined) {
            merged[col] = "";
          }
        });
      }

      setInitialData(merged);
      setFormData(merged);
      setError("");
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
  }, [isOpen, banner, allColumns]);

  if (!show || !banner) return null;

  const handleChange = (key: string, val: any) => {
    setFormData((prev) => ({ ...prev, [key]: val }));
  };

  const parseDurationFromVal = (val: any, createdAtVal?: any) => {
    const expiryMs = parseAutoDeleteExpiry(val, createdAtVal);
    if (!expiryMs || expiryMs <= Date.now()) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0 };
    }
    const totalSecs = Math.floor((expiryMs - Date.now()) / 1000);
    const days = Math.floor(totalSecs / 86400);
    const hours = Math.floor((totalSecs % 86400) / 3600);
    const minutes = Math.floor((totalSecs % 3600) / 60);
    const seconds = totalSecs % 60;
    return { days, hours, minutes, seconds };
  };

  const isDateField = (key: string, val: any) => {
    if (!key) return false;
    if (isBannerImageField(key) || isBannerLinkField(key) || isBannerAutoDeleteField(key)) {
      return false;
    }
    const lower = key.toLowerCase();
    const isDateName =
      lower === "date" ||
      lower === "time" ||
      lower === "timestamp" ||
      lower.endsWith("at") ||
      lower.includes("date_") ||
      lower.includes("_date") ||
      lower.includes("time_") ||
      lower.includes("_time") ||
      lower.includes("timestamp") ||
      lower.includes("created") ||
      lower.includes("updated");

    if (isDateName) return true;
    if (val && typeof val === "object" && (typeof val.toDate === "function" || typeof val.seconds === "number" || val._seconds !== undefined)) {
      return true;
    }
    return false;
  };

  const parseToDateTimeParts = (val: any) => {
    let d = new Date();
    try {
      if (val) {
        if (typeof val === "object" && typeof val.toDate === "function") {
          d = val.toDate();
        } else if (val instanceof Date) {
          d = val;
        } else if (typeof val === "object" && (val.seconds !== undefined || val._seconds !== undefined)) {
          const secs = val.seconds ?? val._seconds;
          const nanos = val.nanoseconds ?? val._nanoseconds ?? 0;
          d = new Date(secs * 1000 + nanos / 1000000);
        } else if (typeof val === "number") {
          d = new Date(val < 10000000000 ? val * 1000 : val);
        } else if (typeof val === "string") {
          const parsed = new Date(val);
          if (!isNaN(parsed.getTime())) d = parsed;
        }
      }
    } catch {}
    return {
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate(),
      hour: d.getHours(),
      minute: d.getMinutes(),
      second: d.getSeconds(),
    };
  };

  const handleSave = async () => {
    if (!hasChanges || !banner) return;
    setSaving(true);
    setError("");

    try {
      const dataToSave: Record<string, any> = {};
      Object.entries(formData).forEach(([k, v]) => {
        if (v !== undefined && v !== "") {
          dataToSave[k] = v;
        } else {
          dataToSave[k] = null;
        }
      });

      let updatedCount = 0;

      // 1. Update in userDb if present
      if (userDb) {
        try {
          const pathRef = resolveBannerPathReference(bannerPath, userDb);
          const docRef = pathRef.type === "collection" ? doc(pathRef.ref, banner.id) : doc(userDb, bannerPath, banner.id);
          await setDoc(docRef, dataToSave, { merge: true });
          updatedCount++;
        } catch (e) {
          console.warn("Update userDb warning:", e);
        }
      }

      if (updatedCount === 0) {
        const docRef = doc(db, bannerPath, banner.id);
        await setDoc(docRef, dataToSave, { merge: true });
      }

      onUpdated({ id: banner.id, ...dataToSave });
      onClose();
    } catch (err: any) {
      console.error("Error updating banner:", err);
      setError(formatFirestoreError(err, "Failed to update banner data."));
    } finally {
      setSaving(false);
    }
  };

  const name =
    formData.name ||
    formData.title ||
    formData.bannerName ||
    formData.heading ||
    formData.label ||
    "Banner";

  const bannerImage = findHeaderBannerImage(formData);

  return (
    <>
      <div
        className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md transition-opacity duration-300 ease-in-out pointer-events-auto ${
          animateIn ? "opacity-100" : "opacity-0"
        }`}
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
                <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">Edit Banner Details</h3>
                <p className="text-xs text-zinc-400">Update record fields for {name}</p>
              </div>
              <button
                onClick={requestClose}
                disabled={saving}
                className="px-2.5 py-1.5 rounded-md text-zinc-400 hover:text-white transition-colors hover:bg-zinc-800 flex items-center justify-center cursor-pointer disabled:opacity-50"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Banner Header Summary */}
            <div className="flex flex-col sm:flex-row items-center gap-3 p-3 bg-zinc-950/80 border border-zinc-800 rounded-lg">
              {bannerImage ? (
                <img
                  src={bannerImage}
                  alt={String(name || "Banner")}
                  title="Click to view full screen"
                  className="w-16 h-14 sm:w-20 sm:h-16 rounded-lg object-cover border border-zinc-700 cursor-pointer hover:opacity-90 transition-opacity shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewPhoto?.(bannerImage, banner);
                  }}
                />
              ) : (
                <div className="w-14 h-12 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-400 shrink-0">
                  <ImageIcon className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0 flex-1 text-center sm:text-left">
                <h4 className="text-xs sm:text-sm font-bold text-white truncate">{name}</h4>
                <p className="text-[10px] font-mono text-zinc-500 mt-0.5">ID: {banner.id}</p>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-md bg-red-500/20 border border-red-500/40 text-red-300 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Editable Fields Form */}
            <div className="space-y-3 pt-1">
              {allEditableKeys.map((key) => {
                const val = formData[key];
                const isBool = typeof val === "boolean";
                const isAutoDel = isBannerAutoDeleteField(key);
                const isDate = isDateField(key, val);

                if (isBool) {
                  return (
                    <div key={key} className="space-y-1">
                      <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
                        {key}
                      </label>
                      <CustomSelect
                        value={val ? "true" : "false"}
                        options={[
                          { label: "true", value: "true" },
                          { label: "false", value: "false" },
                        ]}
                        onChange={(v) => handleChange(key, v === "true")}
                        disabled={saving}
                        searchable={false}
                      />
                    </div>
                  );
                }

                if (isAutoDel) {
                  const duration = parseDurationFromVal(formData[key] ?? val, banner.createdAt);

                  const updateDuration = (unit: "days" | "hours" | "minutes" | "seconds", unitVal: number) => {
                    const current = parseDurationFromVal(formData[key] ?? val, banner.createdAt);
                    const newDur = { ...current, [unit]: unitVal };
                    const totalSecs =
                      newDur.days * 86400 +
                      newDur.hours * 3600 +
                      newDur.minutes * 60 +
                      newDur.seconds;

                    if (totalSecs > 0) {
                      const newExpiryIso = new Date(Date.now() + totalSecs * 1000).toISOString();
                      handleChange(key, newExpiryIso);
                    } else {
                      handleChange(key, "");
                    }
                  };

                  return (
                    <div key={key} className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg space-y-2">
                      <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
                        {key} (Auto Delete Duration)
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 items-center">
                        <div>
                          <CustomSelect
                            value={duration.days}
                            options={Array.from({ length: 366 }, (_, i) => ({ label: `${i}d`, value: i }))}
                            onChange={(v) => updateDuration("days", Number(v))}
                            disabled={saving}
                            searchable={true}
                          />
                        </div>
                        <div>
                          <CustomSelect
                            value={duration.hours}
                            options={HOURS.map((h) => ({ label: `${h}h`, value: h }))}
                            onChange={(v) => updateDuration("hours", Number(v))}
                            disabled={saving}
                            searchable={true}
                          />
                        </div>
                        <div>
                          <CustomSelect
                            value={duration.minutes}
                            options={MINUTES.map((m) => ({ label: `${m}m`, value: m }))}
                            onChange={(v) => updateDuration("minutes", Number(v))}
                            disabled={saving}
                            searchable={true}
                          />
                        </div>
                        <div>
                          <CustomSelect
                            value={duration.seconds}
                            options={SECONDS.map((s) => ({ label: `${s}s`, value: s }))}
                            onChange={(v) => updateDuration("seconds", Number(v))}
                            disabled={saving}
                            searchable={true}
                          />
                        </div>
                      </div>
                    </div>
                  );
                }

                if (isDate) {
                  const parts = parseToDateTimeParts(val);
                  const daysInMonth = getDaysInMonth(parts.year, parts.month);

                  const updatePart = (partKey: string, partVal: any) => {
                    const currentParts = parseToDateTimeParts(formData[key]);
                    const newParts = { ...currentParts, [partKey]: partVal };
                    const newDate = new Date(newParts.year, newParts.month - 1, newParts.day, newParts.hour, newParts.minute, newParts.second);
                    handleChange(key, newDate.toISOString());
                  };

                  return (
                    <div key={key} className="p-3.5 bg-zinc-950/60 border border-zinc-800 rounded-lg space-y-3">
                      <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
                        {key} (Enterprise Calendar & Time)
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <div>
                          <span className="block text-[10px] text-zinc-500 mb-1 font-mono">Year</span>
                          <CustomSelect
                            value={parts.year}
                            options={YEARS.map((y) => ({ label: String(y), value: y }))}
                            onChange={(v) => updatePart("year", v)}
                            disabled={saving}
                            searchable={true}
                          />
                        </div>
                        <div>
                          <span className="block text-[10px] text-zinc-500 mb-1 font-mono">Month</span>
                          <CustomSelect
                            value={parts.month}
                            options={MONTHS.map((m) => ({ label: String(m.monthNumber), value: m.monthNumber }))}
                            onChange={(v) => updatePart("month", v)}
                            disabled={saving}
                            searchable={true}
                          />
                        </div>
                        <div>
                          <span className="block text-[10px] text-zinc-500 mb-1 font-mono">Day</span>
                          <CustomSelect
                            value={parts.day}
                            options={Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => ({ label: String(d).padStart(2, "0"), value: d }))}
                            onChange={(v) => updatePart("day", v)}
                            disabled={saving}
                            searchable={true}
                          />
                        </div>
                        <div>
                          <span className="block text-[10px] text-zinc-500 mb-1 font-mono">Hour</span>
                          <CustomSelect
                            value={parts.hour}
                            options={HOURS.map((h) => ({ label: String(h).padStart(2, "0"), value: h }))}
                            onChange={(v) => updatePart("hour", v)}
                            disabled={saving}
                            searchable={true}
                          />
                        </div>
                        <div>
                          <span className="block text-[10px] text-zinc-500 mb-1 font-mono">Minute</span>
                          <CustomSelect
                            value={parts.minute}
                            options={MINUTES.map((m) => ({ label: String(m.monthNumber), value: m.monthNumber }))}
                            onChange={(v) => updatePart("minute", v)}
                            disabled={saving}
                            searchable={true}
                          />
                        </div>
                        <div>
                          <span className="block text-[10px] text-zinc-500 mb-1 font-mono">Second</span>
                          <CustomSelect
                            value={parts.second}
                            options={SECONDS.map((s) => ({ label: String(s).padStart(2, "0"), value: s }))}
                            onChange={(v) => updatePart("second", v)}
                            disabled={saving}
                            searchable={true}
                          />
                        </div>
                      </div>
                    </div>
                  );
                }

                const valStr =
                  val !== null && val !== undefined
                    ? typeof val === "object"
                      ? JSON.stringify(val)
                      : String(val)
                    : "";

                return (
                  <div key={key} className="space-y-1">
                    <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
                      {key}
                    </label>
                    <input
                      type="text"
                      value={valStr}
                      onChange={(e) => handleChange(key, e.target.value)}
                      disabled={saving}
                      className="w-full px-3.5 py-2.5 rounded-md bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-blue-500 transition-colors placeholder:text-zinc-700"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Modal Footer Buttons */}
          <div className="pt-4 flex items-center justify-end gap-3 border-t border-zinc-800 mt-4">
            <button
              type="button"
              onClick={requestClose}
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !hasChanges}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors flex items-center gap-2 disabled:opacity-50 cursor-pointer shadow-lg"
            >
              {saving ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Discard Changes Warning Modal */}
      {showDiscardModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 max-w-sm w-full space-y-4 shadow-2xl text-center">
            <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-white">Discard Unsaved Changes?</h4>
              <p className="text-xs text-zinc-400">You have modified banner fields. Are you sure you want to close without saving?</p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDiscardModal(false)}
                className="flex-1 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition-colors cursor-pointer"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardModal(false);
                  onClose();
                }}
                className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

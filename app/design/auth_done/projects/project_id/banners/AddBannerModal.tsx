"use client";

import React, { useEffect, useState, useRef, useMemo } from "react";
import { X, Save, AlertCircle, Plus, Trash2 } from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, setDoc, collection } from "firebase/firestore";
import {
  BannerDataRow,
  resolveBannerPathReference,
  formatFirestoreError,
  STANDARD_BANNER_NAME_FIELDS,
  STANDARD_BANNER_DESCRIPTION_FIELDS,
  STANDARD_BANNER_LINK_FIELDS,
  STANDARD_BANNER_AUTODELETE_FIELDS,
  STANDARD_BANNER_CATEGORY_FIELDS,
  STANDARD_BANNER_IMAGE_FIELDS,
  STANDARD_BANNER_STATUS_FIELDS,
  BANNER_LINK_CATEGORIES,
  BANNER_LINK_TRIGGER_TYPES,
  detectBannerLinkCategory,
} from "@/lib/controllers/banners";
import { HOURS, MINUTES, SECONDS } from "@/lib/common/timeRegistry";

interface AddBannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  bannerPath: string;
  onAdded: (newBanner: BannerDataRow) => void;
  userDb?: any;
  currentUsername?: string;
  rawProjectId?: string;
  allColumns?: string[];
}

interface CustomFieldItem {
  id: string;
  key: string;
  value: string;
}

function CustomSelect({
  value,
  options,
  onChange,
  disabled,
  searchable = true,
  direction = "down",
}: {
  value: any;
  options: { label: string; value: any }[];
  onChange: (val: any) => void;
  disabled?: boolean;
  searchable?: boolean;
  direction?: "up" | "down";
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

  const dropdownPositionClass =
    direction === "up"
      ? "absolute bottom-full left-0 right-0 mb-1 z-50"
      : "absolute top-full left-0 right-0 mt-1 z-50";

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3 py-2 rounded-md bg-zinc-950 border border-zinc-800 text-white font-mono text-xs text-left flex items-center justify-between focus:outline-none focus:border-blue-500 transition-colors disabled:opacity-50 cursor-pointer"
      >
        <span className="truncate">{selectedOption ? selectedOption.label : String(value ?? "")}</span>
        <svg className={`w-4 h-4 text-zinc-400 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className={`${dropdownPositionClass} bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl max-h-60 overflow-y-auto p-1 font-mono text-xs`}>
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

const bannerSections = [
  {
    id: "name",
    label: "Banner Name",
    type: "text",
    keys: STANDARD_BANNER_NAME_FIELDS,
    defaultKey: STANDARD_BANNER_NAME_FIELDS[0] || "name",
    placeholder: "Enter banner name...",
    direction: "down" as const,
  },
  {
    id: "description",
    label: "Banner Description",
    type: "textarea",
    keys: STANDARD_BANNER_DESCRIPTION_FIELDS,
    defaultKey: STANDARD_BANNER_DESCRIPTION_FIELDS[0] || "description",
    placeholder: "Enter banner description...",
    direction: "down" as const,
  },
  {
    id: "image",
    label: "Banner Image",
    type: "text",
    keys: STANDARD_BANNER_IMAGE_FIELDS,
    defaultKey: "image",
    placeholder: "Enter banner image URL...",
    direction: "down" as const,
  },
  {
    id: "link",
    label: "Banner Link",
    type: "text",
    keys: STANDARD_BANNER_LINK_FIELDS,
    defaultKey: STANDARD_BANNER_LINK_FIELDS[0] || "link",
    placeholder: "Enter banner link URL...",
    direction: "down" as const,
  },
  {
    id: "status",
    label: "Banner Status",
    type: "statusSelect",
    keys: STANDARD_BANNER_STATUS_FIELDS,
    defaultKey: "status",
    options: [
      { label: "Active", value: "active" },
      { label: "Inactive", value: "inactive" },
      { label: "Draft", value: "draft" },
    ],
    direction: "up" as const,
  },
  {
    id: "autoDelete",
    label: "Banner Auto Delete",
    type: "durationPicker",
    keys: STANDARD_BANNER_AUTODELETE_FIELDS,
    defaultKey: STANDARD_BANNER_AUTODELETE_FIELDS[0] || "autoDelete",
    placeholder: "Select auto-delete duration...",
    direction: "up" as const,
  },
  {
    id: "category",
    label: "Banner Category",
    type: "text",
    keys: STANDARD_BANNER_CATEGORY_FIELDS,
    defaultKey: STANDARD_BANNER_CATEGORY_FIELDS[0] || "category",
    placeholder: "Enter banner category or type...",
    direction: "up" as const,
  },
];

export default function AddBannerModal({
  isOpen,
  onClose,
  bannerPath,
  onAdded,
  userDb,
  currentUsername,
  rawProjectId,
}: AddBannerModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [autoDeleteDays, setAutoDeleteDays] = useState<number>(0);
  const [autoDeleteHours, setAutoDeleteHours] = useState<number>(0);
  const [autoDeleteMinutes, setAutoDeleteMinutes] = useState<number>(0);
  const [autoDeleteSeconds, setAutoDeleteSeconds] = useState<number>(0);

  const [customFields, setCustomFields] = useState<CustomFieldItem[]>([]);
  const [customFieldToDelete, setCustomFieldToDelete] = useState<CustomFieldItem | null>(null);

  const linkCategoryOptions = useMemo(() => {
    return [
      { label: "Select Link Category...", value: "" },
      ...BANNER_LINK_CATEGORIES.map((cat) => ({
        label: cat.name,
        value: cat.id,
      })),
    ];
  }, []);

  const linkTriggerTypeOptions = useMemo(() => {
    return BANNER_LINK_TRIGGER_TYPES.map((trig) => ({
      label: trig.name,
      value: trig.id,
    }));
  }, []);

  const [formData, setFormData] = useState<Record<string, any>>({
    nameKey: STANDARD_BANNER_NAME_FIELDS[0] || "name",
    nameVal: "",
    descriptionKey: STANDARD_BANNER_DESCRIPTION_FIELDS[0] || "description",
    descriptionVal: "",
    imageKey: "image",
    imageVal: "",
    linkKey: STANDARD_BANNER_LINK_FIELDS[0] || "link",
    linkVal: "",
    linkCategoryVal: "",
    linkCategoryManuallySet: false,
    linkTriggerTypeVal: "entire_banner",
    linkButtonTextVal: "Click Here",
    statusKey: "status",
    statusVal: "active",
    autoDeleteKey: STANDARD_BANNER_AUTODELETE_FIELDS[0] || "autoDelete",
    categoryKey: STANDARD_BANNER_CATEGORY_FIELDS[0] || "category",
    categoryVal: "",
  });

  useEffect(() => {
    if (isOpen) {
      setShow(true);
      setError("");
      setAutoDeleteDays(0);
      setAutoDeleteHours(0);
      setAutoDeleteMinutes(0);
      setAutoDeleteSeconds(0);
      setCustomFields([]);
      setCustomFieldToDelete(null);
      setFormData({
        nameKey: STANDARD_BANNER_NAME_FIELDS[0] || "name",
        nameVal: "",
        descriptionKey: STANDARD_BANNER_DESCRIPTION_FIELDS[0] || "description",
        descriptionVal: "",
        imageKey: "image",
        imageVal: "",
        linkKey: STANDARD_BANNER_LINK_FIELDS[0] || "link",
        linkVal: "",
        linkCategoryVal: "",
        linkCategoryManuallySet: false,
        linkTriggerTypeVal: "entire_banner",
        linkButtonTextVal: "Click Here",
        statusKey: "status",
        statusVal: "active",
        autoDeleteKey: STANDARD_BANNER_AUTODELETE_FIELDS[0] || "autoDelete",
        categoryKey: STANDARD_BANNER_CATEGORY_FIELDS[0] || "category",
        categoryVal: "",
      });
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
  }, [isOpen]);

  useEffect(() => {
    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

  if (!show) return null;

  const handleAddCustomField = () => {
    const newId = `custom_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setCustomFields((prev) => [...prev, { id: newId, key: "", value: "" }]);
  };

  const handleUpdateCustomField = (id: string, field: "key" | "value", val: string) => {
    setCustomFields((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: val } : item))
    );
  };

  const handleRemoveCustomField = (id: string) => {
    setCustomFields((prev) => prev.filter((item) => item.id !== id));
  };

  const handleRequestRemoveCustomField = (item: CustomFieldItem) => {
    if (!item.key.trim() && !item.value.trim()) {
      // If completely empty, remove immediately without warning
      handleRemoveCustomField(item.id);
    } else {
      // If has entered text, show confirmation warning modal
      setCustomFieldToDelete(item);
    }
  };

  const handleConfirmRemoveCustomField = () => {
    if (customFieldToDelete) {
      handleRemoveCustomField(customFieldToDelete.id);
      setCustomFieldToDelete(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameKey = formData.nameKey || "name";
    const bannerName = formData.nameVal?.trim();
    if (!bannerName) {
      setError("Please enter a banner name.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const dataToSave: Record<string, any> = {
        createdAt: new Date().toISOString(),
      };

      bannerSections.forEach(({ id }) => {
        if (id === "autoDelete") {
          const k = formData.autoDeleteKey || "autoDelete";
          const totalSecs =
            autoDeleteDays * 86400 +
            autoDeleteHours * 3600 +
            autoDeleteMinutes * 60 +
            autoDeleteSeconds;
          if (totalSecs > 0) {
            const expiryIso = new Date(Date.now() + totalSecs * 1000).toISOString();
            dataToSave[k] = expiryIso;
          }
        } else {
          const keyField = `${id}Key`;
          const valField = `${id}Val`;
          const k = formData[keyField];
          const v = formData[valField];

          if (k && v !== undefined && v !== null && String(v).trim() !== "") {
            dataToSave[k] = typeof v === "string" ? v.trim() : v;
          }
        }
      });

      // Save custom fields
      customFields.forEach(({ key, value }) => {
        const cleanKey = key.trim();
        const cleanVal = value.trim();
        if (cleanKey && cleanVal !== "") {
          dataToSave[cleanKey] = cleanVal;
        }
      });

      // Save link category & trigger type if link is provided
      if (formData.linkVal?.trim()) {
        if (formData.linkCategoryVal) {
          dataToSave["linkCategory"] = formData.linkCategoryVal;
        }
        if (formData.linkTriggerTypeVal) {
          dataToSave["linkTriggerType"] = formData.linkTriggerTypeVal;
        }
        if (formData.linkTriggerTypeVal === "button_only" && formData.linkButtonTextVal) {
          dataToSave["linkButtonText"] = formData.linkButtonTextVal.trim();
        }
      }

      // Ensure the name field is set
      dataToSave[nameKey] = bannerName;

      // Use sanitized banner name as document ID
      const docId = bannerName.replace(/[^a-zA-Z0-9_\-\s]/g, "").trim().replace(/\s+/g, "_") || "banner";

      let saved = false;

      // 1. Save in userDb if available
      if (userDb) {
        try {
          const pathRef = resolveBannerPathReference(bannerPath, userDb);
          const docRef =
            pathRef.type === "collection"
              ? doc(pathRef.ref, docId)
              : doc(userDb, bannerPath, docId);
          await setDoc(docRef, dataToSave);
          saved = true;
        } catch (e) {
          console.warn("Add to userDb warning:", e);
        }
      }

      if (!saved) {
        const defaultDocRef = doc(db, bannerPath, docId);
        await setDoc(defaultDocRef, dataToSave);
      }

      onAdded({ id: docId, ...dataToSave });
      onClose();
    } catch (err: any) {
      console.error("Error adding new banner:", err);
      setError(formatFirestoreError(err, "Failed to create new banner."));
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
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">
                  Add New Banner
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  All fields are optional. Only provided fields will be saved to the database.
                </p>
                <p className="text-xs text-zinc-400 mt-1">
                  Create a new banner document in collection{" "}
                  <span className="font-mono text-zinc-300">{bannerPath}</span>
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

            {/* Error Alert */}
            {error && (
              <div className="p-3 rounded-md bg-red-500/20 border border-red-500/40 text-red-300 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Form Fields */}
            <form onSubmit={handleSave} className="space-y-4 pt-1">
              {bannerSections.map(({ id, label, type, keys, placeholder, options, direction }) => {
                const keyField = `${id}Key`;
                const valField = `${id}Val`;
                const currentKey = formData[keyField] || keys[0];
                const currentVal = formData[valField] ?? "";

                const keyOptions = keys.map((k) => ({ label: k, value: k }));

                return (
                  <div key={id} className="p-3 bg-zinc-950/60 border border-zinc-800/80 rounded-lg space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
                        {label}
                      </label>
                    </div>

                    {id === "link" ? (
                      <div className="space-y-2.5">
                        {/* Top Row: Key Selector + Link URL Input */}
                        <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-2 items-center">
                          <div>
                            <CustomSelect
                              value={currentKey}
                              options={keyOptions}
                              onChange={(newKey) => setFormData((prev) => ({ ...prev, [keyField]: newKey }))}
                              disabled={saving}
                              searchable={true}
                              direction={direction}
                            />
                          </div>
                          <div>
                            <input
                              type="text"
                              value={currentVal}
                              onChange={(e) => {
                                const val = e.target.value;
                                setFormData((prev) => {
                                  const detected = detectBannerLinkCategory(val);
                                  return {
                                    ...prev,
                                    [valField]: val,
                                    linkCategoryVal: prev.linkCategoryManuallySet
                                      ? prev.linkCategoryVal
                                      : (val.trim() ? detected.categoryId : ""),
                                  };
                                });
                              }}
                              placeholder={placeholder}
                              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-blue-500 transition-colors"
                            />
                          </div>
                        </div>

                        {/* Sub Row: Link Category Dropdown (Left) & Click Trigger Mode (Right) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-zinc-800/80">
                          <div>
                            <label className="block text-[10px] font-mono text-zinc-400 mb-1">
                              Link Category Action:
                            </label>
                            <CustomSelect
                              value={formData.linkCategoryVal || ""}
                              options={linkCategoryOptions}
                              onChange={(catId) => {
                                setFormData((prev) => ({
                                  ...prev,
                                  linkCategoryVal: catId,
                                  linkCategoryManuallySet: true,
                                }));
                              }}
                              disabled={saving}
                              searchable={true}
                              direction={direction}
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-mono text-zinc-400 mb-1">
                              Click Trigger Mode:
                            </label>
                            <CustomSelect
                              value={formData.linkTriggerTypeVal || "entire_banner"}
                              options={linkTriggerTypeOptions}
                              onChange={(trigId) => {
                                setFormData((prev) => ({
                                  ...prev,
                                  linkTriggerTypeVal: trigId,
                                }));
                              }}
                              disabled={saving}
                              searchable={false}
                              direction={direction}
                            />
                          </div>
                        </div>

                        {/* Optional CTA Button Label Input */}
                        {formData.linkTriggerTypeVal === "button_only" && (
                          <div className="pt-1.5 border-t border-zinc-800/50">
                            <label className="block text-[10px] font-mono text-zinc-400 mb-1">
                              CTA Button Text Label:
                            </label>
                            <input
                              type="text"
                              value={formData.linkButtonTextVal || ""}
                              onChange={(e) => setFormData((prev) => ({ ...prev, linkButtonTextVal: e.target.value }))}
                              placeholder="e.g. Shop Now, Download, Learn More..."
                              className="w-full px-3 py-2 rounded-md bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-blue-500 transition-colors"
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                        {/* Key Selector Dropdown */}
                        <div>
                          <CustomSelect
                            value={currentKey}
                            options={keyOptions}
                            onChange={(newKey) => setFormData((prev) => ({ ...prev, [keyField]: newKey }))}
                            disabled={saving}
                            searchable={true}
                            direction={direction}
                          />
                        </div>

                        {/* Value Input / Duration Picker */}
                        <div>
                          {type === "textarea" ? (
                            <textarea
                              rows={2}
                              value={currentVal}
                              onChange={(e) => setFormData((prev) => ({ ...prev, [valField]: e.target.value }))}
                              placeholder={placeholder}
                              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-blue-500 transition-colors"
                            />
                          ) : type === "statusSelect" ? (
                            <CustomSelect
                              value={currentVal}
                              options={options || []}
                              onChange={(v) => setFormData((prev) => ({ ...prev, [valField]: v }))}
                              disabled={saving}
                              searchable={false}
                              direction={direction}
                            />
                          ) : type === "durationPicker" ? (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 items-center">
                              <div>
                                <CustomSelect
                                  value={autoDeleteDays}
                                  options={Array.from({ length: 366 }, (_, i) => ({ label: `${i}d`, value: i }))}
                                  onChange={(v) => setAutoDeleteDays(Number(v))}
                                  searchable={true}
                                  direction={direction}
                                />
                              </div>
                              <div>
                                <CustomSelect
                                  value={autoDeleteHours}
                                  options={HOURS.map((h) => ({ label: `${h}h`, value: h }))}
                                  onChange={(v) => setAutoDeleteHours(Number(v))}
                                  searchable={true}
                                  direction={direction}
                                />
                              </div>
                              <div>
                                <CustomSelect
                                  value={autoDeleteMinutes}
                                  options={MINUTES.map((m) => ({ label: `${m}m`, value: m }))}
                                  onChange={(v) => setAutoDeleteMinutes(Number(v))}
                                  searchable={true}
                                  direction={direction}
                                />
                              </div>
                              <div>
                                <CustomSelect
                                  value={autoDeleteSeconds}
                                  options={SECONDS.map((s) => ({ label: `${s}s`, value: s }))}
                                  onChange={(v) => setAutoDeleteSeconds(Number(v))}
                                  searchable={true}
                                  direction={direction}
                                />
                              </div>
                            </div>
                          ) : (
                            <input
                              type="text"
                              value={currentVal}
                              onChange={(e) => setFormData((prev) => ({ ...prev, [valField]: e.target.value }))}
                              placeholder={placeholder}
                              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-blue-500 transition-colors"
                            />
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Dynamic Custom Fields Section */}
              {customFields.map((field, idx) => (
                <div key={field.id} className="p-3 bg-zinc-950/60 border border-zinc-800/80 rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
                      Custom Field #{idx + 1}
                    </label>
                    <button
                      type="button"
                      onClick={() => handleRequestRemoveCustomField(field)}
                      className="p-1 text-zinc-500 hover:text-red-400 transition-colors rounded hover:bg-zinc-900 cursor-pointer"
                      title="Remove custom field"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
                    <input
                      type="text"
                      value={field.key}
                      onChange={(e) => handleUpdateCustomField(field.id, "key", e.target.value)}
                      placeholder="Field key..."
                      className="w-full px-3 py-2 rounded-md bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-blue-500 transition-colors"
                    />
                    <input
                      type="text"
                      value={field.value}
                      onChange={(e) => handleUpdateCustomField(field.id, "value", e.target.value)}
                      placeholder="Enter custom value..."
                      className="w-full px-3.5 py-2.5 rounded-md bg-zinc-950 border border-zinc-800 text-white font-mono text-xs focus:outline-none focus:border-blue-500 transition-colors"
                    />
                  </div>
                </div>
              ))}

              {/* Add Custom Field Button (Placed right after the last option) */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleAddCustomField}
                  className="w-full py-2.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-dashed border-zinc-700 hover:border-zinc-500 text-zinc-300 hover:text-white text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Plus className="w-4 h-4 text-zinc-400" />
                  <span>Add Custom Field</span>
                </button>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-zinc-800 mt-4">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors flex items-center gap-2 disabled:opacity-50 cursor-pointer shadow-lg"
                >
                  {saving ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
                      <span>Creating...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Create Banner</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Custom Field Delete Warning Modal */}
      {customFieldToDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 max-w-sm w-full space-y-4 shadow-2xl text-center">
            <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-white">Remove Custom Field?</h4>
              <p className="text-xs text-zinc-400">
                This custom field contains entered data ({customFieldToDelete.key || "Custom Field"}). Are you sure you want to remove it?
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCustomFieldToDelete(null)}
                className="flex-1 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemoveCustomField}
                className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

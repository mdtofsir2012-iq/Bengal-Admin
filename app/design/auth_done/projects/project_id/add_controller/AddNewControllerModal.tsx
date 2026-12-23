"use client";

import React, { useState, useEffect } from "react";
import { X, Save, Globe } from "lucide-react";
import { collection, addDoc, getDocs, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { getSvgIconUrl } from "@/lib/svgIcons";
import IconBrowserModal from "@/components/dashboard/projects/IconBrowserModal";

export function generateUniqueControllerNameAndPath(
  baseName: string,
  basePath: string,
  existingControllers: Array<{ name: string; path: string }>
) {
  const existingNames = new Set(existingControllers.map((c) => c.name.toLowerCase()));
  const existingPaths = new Set(existingControllers.map((c) => c.path.toLowerCase()));

  const cleanBaseName = baseName.replace(/\s+\d+$/, "").trim();
  const cleanBasePath = basePath.replace(/\d+$/, "").trim();

  let newName = cleanBaseName;
  let newPath = cleanBasePath;

  if (!existingNames.has(newName.toLowerCase())) {
    return { name: newName, path: newPath };
  }

  let counter = 2;
  while (existingNames.has(`${cleanBaseName} ${counter}`.toLowerCase())) {
    counter++;
  }
  newName = `${cleanBaseName} ${counter}`;

  counter = 2;
  while (existingPaths.has(`${cleanBasePath}${counter}`.toLowerCase())) {
    counter++;
  }
  newPath = `${cleanBasePath}${counter}`;

  return { name: newName, path: newPath };
}

interface AddNewControllerModalProps {
  isOpen: boolean;
  onClose: () => void;
  username: string;
  projectId: string;
  baseName: string;
  basePath: string;
  baseIconName: string;
  baseId?: string;
  onSuccess?: (name: string, path: string) => void;
}

export default function AddNewControllerModal({
  isOpen,
  onClose,
  username,
  projectId,
  baseName,
  basePath,
  baseIconName,
  baseId,
  onSuccess,
}: AddNewControllerModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);

  const [name, setName] = useState("");
  const [path, setPath] = useState("");
  const [iconName, setIconName] = useState("");
  const [isIconModalOpen, setIsIconModalOpen] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [pathModified, setPathModified] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShow(true);
      setErrorMsg("");
      setPathModified(false);
      const timer = setTimeout(() => setAnimateIn(true), 20);

      const fetchExistingAndGenerate = async () => {
        try {
          const controllerCollRef = collection(db, "users", username, "projects", projectId, "controller");
          const snap = await getDocs(controllerCollRef);
          const list: Array<{ name: string; path: string }> = [];
          snap.forEach((d) => {
            const data = d.data();
            if (data.name && data.path) {
              list.push({ name: data.name, path: data.path });
            }
          });

          const unique = generateUniqueControllerNameAndPath(baseName || "Collection", basePath || "collection", list);
          setName(unique.name);
          setPath(unique.path);
          setIconName(baseIconName ? getSvgIconUrl("lucide", baseIconName, "white") : "");
        } catch (err) {
          console.error("Error generating unique name/path:", err);
          setName(`${baseName} 2`);
          setPath(`${basePath}2`);
          setIconName(baseIconName ? getSvgIconUrl("lucide", baseIconName, "white") : "");
        }
      };

      fetchExistingAndGenerate();

      return () => clearTimeout(timer);
    } else {
      setAnimateIn(false);
      const timer = setTimeout(() => setShow(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen, baseName, basePath, baseIconName, username, projectId]);

  if (!show) return null;

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setName(val);
    if (!pathModified) {
      // Auto slugify name to path if user hasn't manually edited the path
      const slug = val
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
      setPath(slug);
    }
  };

  const handlePathChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPath(e.target.value.replace(/[^a-zA-Z0-9_\/]/g, ""));
    setPathModified(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !path.trim()) {
      setErrorMsg("Name and Path are required.");
      return;
    }

    setIsSaving(true);
    setErrorMsg("");

    try {
      const controllerCollRef = collection(db, "users", username, "projects", projectId, "controller");

      const resolvedId =
        (baseId && baseId.toLowerCase().includes("user")) ||
        (basePath && basePath.toLowerCase().includes("user")) ||
        basePath === "users" ||
        baseName.toLowerCase().includes("user")
          ? "users"
          : (basePath === "products" || (baseId && baseId.toLowerCase().includes("product"))
              ? "products"
              : (basePath === "orders" || (baseId && baseId.toLowerCase().includes("order")) || baseName.toLowerCase().includes("order")
                  ? "orders"
                  : (baseId || "users")));

      await addDoc(controllerCollRef, {
        id: resolvedId,
        name: name.trim(),
        path: path.trim().replace(/^\/+/, ""),
        iconUrl: iconName.trim() || getSvgIconUrl("lucide", "folder", "white"),
        createdAt: serverTimestamp(),
      });

      if (onSuccess) onSuccess(name.trim(), path.trim());
      onClose();
    } catch (error: any) {
      console.error("Error creating new controller:", error);
      setErrorMsg("Failed to create controller. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm transition-opacity duration-300 ease-in-out ${
          animateIn ? "opacity-100" : "opacity-0"
        }`}
        onClick={onClose}
      >
        <div
          className={`relative w-full max-w-lg bg-zinc-900 border border-zinc-700/80 rounded-xl p-6 space-y-6 shadow-2xl shadow-black transform transition-transform duration-300 ease-out ${
            animateIn ? "scale-100 translate-y-0" : "scale-95 translate-y-4"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-3">
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">Add New Controller</h3>
              <p className="text-xs text-zinc-400">Create a custom collection route.</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white transition-colors p-1.5 rounded-md hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-md bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-300">Controller Name</label>
            <input
              type="text"
              value={name}
              onChange={handleNameChange}
              placeholder={`e.g. ${baseName || "Orders"}`}
              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-950 border border-zinc-800 text-white text-xs placeholder:text-zinc-600 focus:outline-none focus:border-blue-600 transition-colors"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-300">Collection Path</label>
            <input
              type="text"
              value={path}
              onChange={handlePathChange}
              placeholder={`e.g. ${basePath || "orders"}`}
              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-950 border border-zinc-800 text-white text-xs placeholder:text-zinc-600 focus:outline-none focus:border-blue-600 transition-colors font-mono"
              required
            />
            <p className="text-[10px] text-zinc-500">Lowercase letters, numbers, and underscores only.</p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-300">Icon URL</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={iconName}
                  onChange={(e) => setIconName(e.target.value)}
                  placeholder="https://api.iconify.design/lucide/..."
                  className="w-full pl-3.5 pr-9 py-2.5 rounded-md bg-zinc-950 border border-zinc-800 text-white text-xs placeholder:text-zinc-600 focus:outline-none focus:border-blue-600 transition-colors font-mono"
                />
                {iconName.trim() && (
                  <div className="absolute right-2.5 top-2.5 text-zinc-500 pointer-events-none">
                    <img
                      src={iconName.trim()}
                      alt="Preview"
                      className="w-4 h-4 object-contain"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = "none";
                      }}
                    />
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsIconModalOpen(true)}
                className="px-3.5 py-2.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer border border-zinc-700/60 shadow-sm"
              >
                <Globe className="w-4 h-4 text-zinc-300" />
                <span>Browse Icon</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="flex-1 py-2.5 rounded-md text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || !name || !path}
              className={`flex-1 py-2.5 rounded-md text-xs font-semibold transition-colors shadow-sm flex items-center justify-center gap-1.5 ${
                isSaving || !name || !path
                  ? "bg-[#27272A] text-zinc-500 cursor-not-allowed"
                  : "bg-[#1D4ED8] hover:bg-[#1a44c7] text-white cursor-pointer"
              }`}
            >
              {isSaving ? (
                <>
                  <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save</span>
              )}
            </button>
          </div>
        </form>
      </div>
      </div>

      <IconBrowserModal
        isOpen={isIconModalOpen}
        onClose={() => setIsIconModalOpen(false)}
        onSelectIcon={(url) => setIconName(url)}
      />
    </>
  );
}

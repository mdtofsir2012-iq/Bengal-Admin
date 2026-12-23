"use client";

import React, { useState, useEffect } from "react";
import { Search, X, Loader2, Maximize2, Minimize2 } from "lucide-react";
import { searchOnlineIcons, OnlineSvgIcon } from "@/lib/svgIcons";

interface IconBrowserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectIcon: (svgUrl: string) => void;
}

export default function IconBrowserModal({
  isOpen,
  onClose,
  onSelectIcon,
}: IconBrowserModalProps) {
  const [query, setQuery] = useState("");
  const [icons, setIcons] = useState<OnlineSvgIcon[]>([]);
  const [loading, setLoading] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [animateModal, setAnimateModal] = useState(false);
  const [isRendered, setIsRendered] = useState(isOpen);

  useEffect(() => {
    if (isOpen) {
      setIsRendered(true);
      setQuery("");
      setIsFullscreen(false);
      loadIcons("ui");
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
      const timer = setTimeout(() => setAnimateModal(true), 10);
      return () => clearTimeout(timer);
    } else {
      setAnimateModal(false);
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      const timer = setTimeout(() => setIsRendered(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Debounced live search as user types
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      loadIcons(query.trim() || "ui");
    }, 300);
    return () => clearTimeout(timer);
  }, [query, isOpen]);

  const loadIcons = async (searchQuery: string) => {
    setLoading(true);
    try {
      const results = await searchOnlineIcons(searchQuery || "ui", 150);
      setIcons(results);
    } catch (err) {
      console.error("Error loading online SVG icons:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSmoothClose = () => {
    setAnimateModal(false);
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
    setTimeout(() => {
      onClose();
    }, 300);
  };

  if (!isRendered) return null;

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md transition-opacity duration-300 ease-in-out ${isFullscreen ? "p-0" : "p-4"} ${animateModal ? "opacity-100" : "opacity-0"}`}>
      <div className={`bg-zinc-900 border border-zinc-800 flex flex-col shadow-2xl overflow-hidden transform transition-all duration-300 ease-out ${
        isFullscreen
          ? `w-full h-full rounded-none border-0 ${animateModal ? "opacity-100 scale-100" : "opacity-0 scale-95"}`
          : `w-full max-w-4xl h-[85vh] rounded-xl ${animateModal ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-4"}`
      }`}>
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800/60">
          <div>
            <h3 className="text-lg font-bold text-white tracking-tight">
              Browse SVG Icons
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Search and select an icon for your controller.
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
              title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={handleSmoothClose}
              className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="p-6 pt-4 pb-2">
          <div className="relative w-full">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search icons (e.g. database, users, shield)..."
              autoFocus
              className="w-full pl-10 pr-4 py-2.5 rounded-md bg-zinc-950 border border-zinc-800 text-white text-xs placeholder:text-zinc-600 focus:outline-none focus:border-blue-600 transition-colors font-mono"
            />
          </div>
        </div>

        {/* Icon Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading && icons.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center space-y-3 text-zinc-400">
              <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8]" />
              <p className="text-xs">Searching online icons...</p>
            </div>
          ) : icons.length === 0 ? (
            <div className="py-20 text-center space-y-2">
              <p className="text-sm text-zinc-400">No icons found for &quot;{query}&quot;</p>
              <p className="text-xs text-zinc-500">Try searching with a different keyword.</p>
            </div>
          ) : (
            <div className={`grid gap-3.5 ${isFullscreen ? "grid-cols-3 sm:grid-cols-5 md:grid-cols-[repeat(7,_minmax(0,_1fr))]" : "grid-cols-3 sm:grid-cols-5 md:grid-cols-[repeat(7,_minmax(0,_1fr))]"}`}>
              {icons.map((icon) => (
                <button
                  key={icon.id}
                  type="button"
                  onClick={() => {
                    onSelectIcon(icon.svgUrl);
                    handleSmoothClose();
                  }}
                  title={icon.title}
                  className="p-3.5 rounded-lg bg-transparent border border-transparent hover:bg-zinc-800 hover:border-zinc-700 flex flex-col items-center justify-center gap-2.5 transition-all cursor-pointer group"
                >
                  <img
                    src={icon.svgUrl}
                    alt={icon.title}
                    className="w-6 h-6 object-contain"
                  />
                  <span className="text-[11px] text-zinc-400 group-hover:text-white truncate w-full text-center font-medium transition-colors" title={icon.title}>
                    {icon.title}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState, useMemo } from "react";
import { X, User, MoreVertical, Copy, Share2, Download, Check } from "lucide-react";
import {
  detectImageUrl,
  formatImageUrl,
  isValidImageUrl,
  isVideoUrl,
  isPinterestPinPageUrl,
  resolvePinterestPinUrl,
} from "@/lib/Account_Avatar/UrlDetector";
import { downloadImageAccess } from "./Downloader";
import VideoProfileIconView from "./VideoView";

export interface ImageProfileIconViewProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl?: string | null;
  photoURL?: string | null;
  iconUrl?: string | null;
  logoUrl?: string | null;
  videoUrl?: string | null;
  mediaUrl?: string | null;
  name?: string | null;
  username?: string | null;
  projectName?: string | null;
  user?: any | null;
  project?: any | null;
}

export default function ImageProfileIconView({
  isOpen,
  onClose,
  imageUrl,
  photoURL,
  iconUrl,
  logoUrl,
  videoUrl,
  mediaUrl,
  name,
  username,
  projectName,
  user,
  project,
}: ImageProfileIconViewProps) {
  const candidates = [
    imageUrl,
    photoURL,
    iconUrl,
    logoUrl,
    videoUrl,
    mediaUrl,
    user?.photoURL,
    user?.avatar,
    user?.image,
    user?.imageUrl,
    user?.iconUrl,
    user?.logoUrl,
    user?.videoUrl,
    user?.mediaUrl,
    user?.src,
    user?.url,
    project?.photoURL,
    project?.avatar,
    project?.image,
    project?.imageUrl,
    project?.iconUrl,
    project?.logoUrl,
    project?.videoUrl,
    project?.mediaUrl,
    project?.src,
    project?.url,
    project,
    user,
  ];

  const rawImage = detectImageUrl(candidates) || "";

  if (isOpen && rawImage && isVideoUrl(rawImage)) {
    return (
      <VideoProfileIconView
        isOpen={isOpen}
        onClose={onClose}
        videoUrl={rawImage}
        imageUrl={imageUrl}
        photoURL={photoURL}
        iconUrl={iconUrl}
        logoUrl={logoUrl}
        mediaUrl={mediaUrl}
        name={name}
        username={username}
        projectName={projectName}
        user={user}
        project={project}
      />
    );
  }

  const [resolvedPinterestUrl, setResolvedPinterestUrl] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && rawImage && isPinterestPinPageUrl(rawImage)) {
      let isMounted = true;
      resolvePinterestPinUrl(rawImage).then((directUrl) => {
        if (isMounted && directUrl) {
          setResolvedPinterestUrl(directUrl);
        }
      });
      return () => {
        isMounted = false;
      };
    } else {
      setResolvedPinterestUrl(null);
    }
  }, [rawImage, isOpen]);

  // Priority list of image sources to try for full screen display
  const imageSources = useMemo(() => {
    if (!rawImage && !resolvedPinterestUrl) return [];
    const list: string[] = [];

    if (resolvedPinterestUrl) {
      list.push(resolvedPinterestUrl);
    }

    if (rawImage) {
      const formatted = formatImageUrl(rawImage, 1200);
      if (rawImage.includes("googleusercontent.com") || rawImage.includes("ggpht.com")) {
        if (formatted && formatted !== rawImage) list.push(formatted);
        list.push(rawImage);
        const strippedGoogle = rawImage.replace(/=[sw]\d+(-c)?/i, "");
        if (strippedGoogle && !list.includes(strippedGoogle)) list.push(strippedGoogle);
      } else {
        if (formatted && !list.includes(formatted)) list.push(formatted);
        if (rawImage && !list.includes(rawImage)) list.push(rawImage);
      }
    }

    return list.filter((src) => isValidImageUrl(src));
  }, [rawImage, resolvedPinterestUrl]);

  const [currentSourceIndex, setCurrentSourceIndex] = useState(0);
  const [hasError, setHasError] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    setCurrentSourceIndex(0);
    setHasError(false);
    setIsMenuOpen(false);
    setToastMessage(null);
  }, [rawImage, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isMenuOpen) {
          setIsMenuOpen(false);
        } else {
          onClose();
        }
      }
    };

    if (isOpen) {
      const prevBodyOverflow = document.body.style.overflow;
      const prevHtmlOverflow = document.documentElement.style.overflow;

      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);

      return () => {
        document.body.style.overflow = prevBodyOverflow;
        document.documentElement.style.overflow = prevHtmlOverflow;
        window.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [isOpen, isMenuOpen, onClose]);

  // Prevent browser Back button from navigating away while image viewer is open
  useEffect(() => {
    if (!isOpen) return;

    try {
      window.history.pushState({ imageViewerOpen: true }, "", window.location.href);
    } catch {}

    const handlePopState = () => {
      onClose();
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [isOpen]);





  if (!isOpen) return null;

  const currentImageSrc = imageSources[currentSourceIndex] || "";
  const displayName = name || username || projectName || project?.name || project?.projectName || user?.name || user?.username || null;

  const handleImgError = () => {
    if (currentSourceIndex < imageSources.length - 1) {
      setCurrentSourceIndex((prev) => prev + 1);
    } else {
      setHasError(true);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  };

  const toggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setIsMenuOpen((prev) => !prev);
  };

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!currentImageSrc) return;
    setIsMenuOpen(false);
    showToast("Downloading image...");

    const result = await downloadImageAccess(currentImageSrc, {
      displayName: displayName || undefined,
    });

    if (result.success) {
      showToast("Image downloaded");
    } else {
      showToast("Could not download image");
    }
  };

  const handleCopyLink = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!currentImageSrc) return;
    try {
      await navigator.clipboard.writeText(currentImageSrc);
      setIsMenuOpen(false);
      showToast("Link copied to clipboard");
    } catch (err) {
      console.error("Failed to copy image link:", err);
    }
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!currentImageSrc) return;

    setIsMenuOpen(false);

    let absoluteUrl = currentImageSrc;
    try {
      absoluteUrl = new URL(currentImageSrc, window.location.href).href;
    } catch {
      absoluteUrl = currentImageSrc;
    }

    const shareTitle = displayName ? `${displayName}'s Profile Picture` : "Profile Picture";

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: shareTitle,
          url: absoluteUrl,
        });
        return;
      } catch (err: any) {
        if (err?.name === "AbortError" || err?.name === "NotAllowedError") {
          return;
        }
        console.error("Native device share error:", err);
      }
    }

    // Fallback: Copy URL to clipboard if Web Share API is unavailable or denied
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(absoluteUrl);
        showToast("Image link copied to clipboard!");
      } else {
        showToast("Native share not supported on this browser");
      }
    } catch {
      showToast("Unable to share image");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[99999] w-screen h-screen overflow-hidden bg-black/95 flex items-center justify-center p-2 sm:p-4 select-none"
      onClick={() => setIsMenuOpen(false)}
    >
      {/* Facebook/Google style Ambient Blurred Background */}
      {!hasError && currentImageSrc && (
        <img
          src={currentImageSrc}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover blur-3xl opacity-40 scale-125 pointer-events-none transition-all duration-500"
        />
      )}

      {/* Top Floating Controls - Pure Icon Buttons Only */}
      <div
        className="absolute top-4 right-4 sm:top-5 sm:right-5 z-50 flex items-center gap-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 3-Dots More Options Button */}
        {currentImageSrc && !hasError && (
          <div className="relative z-50">
            <button
              type="button"
              onClick={toggleMenu}
              className="p-1.5 text-zinc-400 hover:text-white transition-colors duration-200 cursor-pointer"
              aria-label="More options"
              title="More options"
            >
              <MoreVertical className="w-5 h-5 pointer-events-none" />
            </button>

            {/* Compact Dropdown Menu Popup - Glass Style */}
            {isMenuOpen && (
              <div
                className="absolute right-0 mt-1 w-36 bg-zinc-900/75 border border-white/15 rounded-xl shadow-2xl p-1 backdrop-blur-2xl animate-in fade-in duration-150 z-[100000] flex flex-col gap-0.5"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={handleDownload}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer text-left font-medium"
                >
                  <Download className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>Download</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer text-left font-medium"
                >
                  <Copy className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>Copy Link</span>
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer text-left font-medium"
                >
                  <Share2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>Share</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Close Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="p-1.5 text-zinc-400 hover:text-white transition-colors duration-200 cursor-pointer"
          aria-label="Close full screen view"
          title="Close"
        >
          <X className="w-5 h-5 pointer-events-none" />
        </button>
      </div>

      {/* Main Crisp Image */}
      {!hasError && currentImageSrc ? (
        <img
          src={currentImageSrc}
          alt={displayName || "Profile Icon"}
          referrerPolicy="no-referrer"
          className="relative z-10 w-auto h-auto max-w-full max-h-full object-contain shadow-2xl transition-all duration-200"
          onError={handleImgError}
          onClick={(e) => {
            e.stopPropagation();
            if (isMenuOpen) {
              setIsMenuOpen(false);
            }
          }}
        />
      ) : (
        <div className="relative z-10 w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-zinc-900 flex flex-col items-center justify-center text-zinc-400 shadow-2xl">
          {displayName ? (
            <span className="text-8xl font-black text-white tracking-widest">
              {displayName.charAt(0).toUpperCase()}
            </span>
          ) : (
            <User className="w-40 h-40 text-zinc-600" />
          )}
        </div>
      )}

      {/* Bottom Right Toast Notification */}
      {toastMessage && (
        <div
          className="fixed bottom-5 right-5 z-[100000] flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-900/95 border border-zinc-800 text-xs font-medium text-white shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

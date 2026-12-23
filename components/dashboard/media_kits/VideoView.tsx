"use client";

import React, { useEffect, useState, useRef, useMemo } from "react";
import {
  X,
  Play,
  Pause,
  Volume,
  Volume1,
  Volume2,
  VolumeX,
  MoreVertical,
  Copy,
  Share2,
  Download,
  Check,
  Video,
  Expand,
  Shrink,
  PictureInPicture2,
  Settings,
  ChevronRight,
  ChevronLeft,
  Gauge,
} from "lucide-react";
import {
  detectImageUrl,
  formatImageUrl,
  isValidImageUrl,
  isVideoUrl,
  extractYouTubeId,
} from "@/lib/Account_Avatar/UrlDetector";
import { downloadImageAccess } from "./Downloader";

export interface VideoProfileIconViewProps {
  isOpen: boolean;
  onClose: () => void;
  videoUrl?: string | null;
  mediaUrl?: string | null;
  imageUrl?: string | null;
  photoURL?: string | null;
  iconUrl?: string | null;
  logoUrl?: string | null;
  name?: string | null;
  username?: string | null;
  projectName?: string | null;
  user?: any | null;
  project?: any | null;
  autoPlay?: boolean;
  loop?: boolean;
  muted?: boolean;
}

export default function VideoProfileIconView({
  isOpen,
  onClose,
  videoUrl,
  mediaUrl,
  imageUrl,
  photoURL,
  iconUrl,
  logoUrl,
  name,
  username,
  projectName,
  user,
  project,
  autoPlay = true,
  loop = true,
  muted = false,
}: VideoProfileIconViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);

  const candidates = [
    videoUrl,
    mediaUrl,
    imageUrl,
    photoURL,
    iconUrl,
    logoUrl,
    user?.videoUrl,
    user?.mediaUrl,
    user?.photoURL,
    user?.avatar,
    user?.image,
    user?.imageUrl,
    user?.iconUrl,
    user?.logoUrl,
    user?.url,
    project?.videoUrl,
    project?.mediaUrl,
    project?.photoURL,
    project?.iconUrl,
    project?.logoUrl,
    project?.url,
    project,
    user,
  ];

  const rawVideo = useMemo(() => {
    for (const item of candidates) {
      if (typeof item === "string" && isValidImageUrl(item)) {
        return item.trim();
      }
      const detected = detectImageUrl(item);
      if (detected) return detected;
    }
    return "";
  }, [candidates]);

  const currentVideoSrc = useMemo(
    () => (rawVideo ? formatImageUrl(rawVideo, 2048) : ""),
    [rawVideo]
  );
  const youTubeId = useMemo(
    () => (rawVideo ? extractYouTubeId(rawVideo) : null),
    [rawVideo]
  );
  const displayName = name || username || projectName || project?.name || project?.projectName || user?.name || user?.username || null;

  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isMuted, setIsMuted] = useState(muted);
  const [volume, setVolume] = useState(muted ? 0 : 1);
  const [prevVolume, setPrevVolume] = useState(muted ? 1 : 1);
  const [hasError, setHasError] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [overlayIcon, setOverlayIcon] = useState<"play" | "pause" | null>(null);
  const [isOverlayVisible, setIsOverlayVisible] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [seekTime, setSeekTime] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPiP, setIsPiP] = useState(false);
  const [videoDimensions, setVideoDimensions] = useState<{ width: number; height: number } | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsSubmenu, setSettingsSubmenu] = useState<"main" | "speed">("main");
  const [playbackRate, setPlaybackRate] = useState(1);
  const overlayTimerRef = useRef<NodeJS.Timeout | null>(null);
  const unmountTimerRef = useRef<NodeJS.Timeout | null>(null);

  const containerStyle = useMemo<React.CSSProperties | undefined>(() => {
    const isDocFull =
      typeof document !== "undefined" &&
      Boolean(
        document.fullscreenElement ||
          (document as any).webkitFullscreenElement ||
          (document as any).mozFullScreenElement ||
          (document as any).msFullscreenElement
      );

    if (isFullscreen || isDocFull) return undefined;

    if (videoDimensions && videoDimensions.width > 0 && videoDimensions.height > 0) {
      const aspect = videoDimensions.width / videoDimensions.height;
      return {
        aspectRatio: `${videoDimensions.width} / ${videoDimensions.height}`,
        width: `min(95vw, calc(90vh * ${aspect}))`,
        height: `min(90vh, calc(95vw / ${aspect}))`,
      };
    }

    return {
      maxWidth: "95vw",
      maxHeight: "90vh",
      aspectRatio: "16 / 9",
    };
  }, [isFullscreen, videoDimensions]);

  const displayTime = isSeeking ? seekTime : currentTime;
  const progressPercent = duration > 0 ? Math.max(0, Math.min(100, (displayTime / duration) * 100)) : 0;

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds <= 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const triggerOverlayIcon = (type: "play" | "pause") => {
    if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
    if (unmountTimerRef.current) clearTimeout(unmountTimerRef.current);

    setOverlayIcon(type);
    // Use requestAnimationFrame to ensure CSS transition triggers properly on mount
    requestAnimationFrame(() => {
      setIsOverlayVisible(true);
    });

    overlayTimerRef.current = setTimeout(() => {
      setIsOverlayVisible(false);
      unmountTimerRef.current = setTimeout(() => {
        setOverlayIcon(null);
      }, 500);
    }, 1000);
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
          triggerOverlayIcon("play");
        })
        .catch(() => {});
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
      triggerOverlayIcon("pause");
    }
  };

  const handleMainPlay = () => {
    setIsPlaying(true);
    if (bgVideoRef.current && bgVideoRef.current.paused) {
      bgVideoRef.current.play().catch(() => {});
    }
  };

  const handleMainPause = () => {
    setIsPlaying(false);
    if (bgVideoRef.current && !bgVideoRef.current.paused) {
      bgVideoRef.current.pause();
    }
  };

  const handleMainTimeUpdate = () => {
    if (videoRef.current) {
      if (!isSeeking) {
        setCurrentTime(videoRef.current.currentTime);
      }
      if (videoRef.current.duration && !isNaN(videoRef.current.duration)) {
        setDuration(videoRef.current.duration);
      }
      if (bgVideoRef.current && !isSeeking) {
        const diff = Math.abs(bgVideoRef.current.currentTime - videoRef.current.currentTime);
        if (diff > 0.3) {
          bgVideoRef.current.currentTime = videoRef.current.currentTime;
        }
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      if (videoRef.current.duration && !isNaN(videoRef.current.duration)) {
        setDuration(videoRef.current.duration);
      }
      if (videoRef.current.videoWidth && videoRef.current.videoHeight) {
        setVideoDimensions({
          width: videoRef.current.videoWidth,
          height: videoRef.current.videoHeight,
        });
      }
    }
  };

  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setSeekTime(newTime);
    setCurrentTime(newTime);
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
    }
    if (bgVideoRef.current) {
      bgVideoRef.current.currentTime = newTime;
    }
  };

  const handleSeekStart = () => {
    setIsSeeking(true);
  };

  const handleSeekEnd = () => {
    setIsSeeking(false);
    if (videoRef.current && !isNaN(seekTime)) {
      videoRef.current.currentTime = seekTime;
      setCurrentTime(seekTime);
    }
  };

  const toggleFullscreen = () => {
    if (!playerContainerRef.current) return;

    const isCurrentlyFull = Boolean(
      document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
    );

    if (!isCurrentlyFull) {
      setIsFullscreen(true);
      if (playerContainerRef.current.requestFullscreen) {
        playerContainerRef.current.requestFullscreen().catch(() => {
          setIsFullscreen(false);
        });
      } else if ((playerContainerRef.current as any).webkitRequestFullscreen) {
        (playerContainerRef.current as any).webkitRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if ((document as any).webkitExitFullscreen) {
        (document as any).webkitExitFullscreen();
      }
    }
  };

  const togglePiP = async () => {
    if (!videoRef.current) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await videoRef.current.requestPictureInPicture();
      } else {
        showToast("Mini player is not supported on this browser");
      }
    } catch (err) {
      console.error("Picture-in-Picture error:", err);
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFull = Boolean(
        document.fullscreenElement ||
          (document as any).webkitFullscreenElement ||
          (document as any).mozFullScreenElement ||
          (document as any).msFullscreenElement
      );
      setIsFullscreen(isFull);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("mozfullscreenchange", handleFullscreenChange);
    document.addEventListener("MSFullscreenChange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("mozfullscreenchange", handleFullscreenChange);
      document.removeEventListener("MSFullscreenChange", handleFullscreenChange);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Enable native browser Auto Picture-in-Picture property
    (video as any).autoPictureInPicture = true;

    const handleEnterPiP = () => setIsPiP(true);
    const handleLeavePiP = () => setIsPiP(false);

    video.addEventListener("enterpictureinpicture", handleEnterPiP);
    video.addEventListener("leavepictureinpicture", handleLeavePiP);

    if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: displayName || "Profile Video",
        });

        navigator.mediaSession.setActionHandler("play", () => {
          videoRef.current?.play().catch(() => {});
        });

        navigator.mediaSession.setActionHandler("pause", () => {
          videoRef.current?.pause();
        });

        navigator.mediaSession.setActionHandler("enterpictureinpicture", async () => {
          if (videoRef.current && !document.pictureInPictureElement) {
            await videoRef.current.requestPictureInPicture();
          }
        });
      } catch (err) {
        console.error("MediaSession setup error:", err);
      }
    }

    return () => {
      video.removeEventListener("enterpictureinpicture", handleEnterPiP);
      video.removeEventListener("leavepictureinpicture", handleLeavePiP);
    };
  }, [rawVideo, isOpen, displayName]);

  useEffect(() => {
    setIsPlaying(autoPlay);
    setIsMuted(muted);
    setVolume(muted ? 0 : 1);
    setPrevVolume(muted ? 1 : 1);
    setHasError(false);
    setIsMenuOpen(false);
    setIsSettingsOpen(false);
    setSettingsSubmenu("main");
    setPlaybackRate(1);
    setToastMessage(null);
    setCurrentTime(0);
    setDuration(0);
    setIsSeeking(false);
    setSeekTime(0);
    setIsPiP(false);
    setVideoDimensions(null);
  }, [rawVideo, isOpen, autoPlay, muted]);

  useEffect(() => {
    if (isOpen && videoRef.current && videoRef.current.videoWidth && videoRef.current.videoHeight) {
      setVideoDimensions({
        width: videoRef.current.videoWidth,
        height: videoRef.current.videoHeight,
      });
    }
  }, [currentVideoSrc, isOpen]);

  const changePlaybackRate = (rate: number) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
    setIsSettingsOpen(false);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isSettingsOpen) {
          setIsSettingsOpen(false);
        } else if (isMenuOpen) {
          setIsMenuOpen(false);
        } else if (isFullscreen) {
          if (document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
          }
        } else {
          onClose();
        }
      } else if (e.key === " " || e.key === "k") {
        if (isOpen && videoRef.current) {
          e.preventDefault();
          togglePlay();
        }
      } else if (e.key === "m") {
        if (isOpen && videoRef.current) {
          e.preventDefault();
          toggleMute();
        }
      } else if (e.key === "f" || e.key === "F") {
        if (isOpen && videoRef.current) {
          e.preventDefault();
          toggleFullscreen();
        }
      } else if (e.key === "i" || e.key === "I") {
        if (isOpen && videoRef.current) {
          e.preventDefault();
          togglePiP();
        }
      } else if (e.key === "ArrowUp") {
        if (isOpen && videoRef.current) {
          e.preventDefault();
          const newVol = Math.min(1, (videoRef.current.volume || 0) + 0.1);
          setVolume(newVol);
          videoRef.current.volume = newVol;
          videoRef.current.muted = false;
          setIsMuted(false);
          setPrevVolume(newVol);
        }
      } else if (e.key === "ArrowDown") {
        if (isOpen && videoRef.current) {
          e.preventDefault();
          const newVol = Math.max(0, (videoRef.current.volume || 0) - 0.1);
          setVolume(newVol);
          videoRef.current.volume = newVol;
          if (newVol === 0) {
            videoRef.current.muted = true;
            setIsMuted(true);
          }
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

  // Prevent browser Back button from navigating away while video viewer is open
  useEffect(() => {
    if (!isOpen) return;

    try {
      window.history.pushState({ videoViewerOpen: true }, "", window.location.href);
    } catch {}

    const handlePopState = () => {
      if (videoRef.current) {
        try {
          videoRef.current.pause();
        } catch {}
      }
      onClose();
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [isOpen]);





  if (!isOpen) return null;

  const toggleMute = () => {
    if (!videoRef.current) return;
    const nextMuted = !videoRef.current.muted;
    videoRef.current.muted = nextMuted;
    setIsMuted(nextMuted);
    if (nextMuted) {
      setPrevVolume(volume > 0 ? volume : 1);
      setVolume(0);
      videoRef.current.volume = 0;
    } else {
      const restored = prevVolume > 0 ? prevVolume : 1;
      setVolume(restored);
      videoRef.current.volume = restored;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    setVolume(newVol);
    if (videoRef.current) {
      videoRef.current.volume = newVol;
      if (newVol === 0) {
        videoRef.current.muted = true;
        setIsMuted(true);
      } else {
        videoRef.current.muted = false;
        setIsMuted(false);
        setPrevVolume(newVol);
      }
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
    setIsSettingsOpen(false);
    setIsMenuOpen((prev) => !prev);
  };

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!currentVideoSrc) return;
    setIsMenuOpen(false);
    showToast("Downloading video...");

    const result = await downloadImageAccess(currentVideoSrc, {
      displayName: displayName || undefined,
      filename: displayName ? `${displayName.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_profile_video.mp4` : "profile_video.mp4",
    });

    if (result.success) {
      showToast("Video downloaded");
    } else {
      showToast("Could not download video");
    }
  };

  const handleCopyLink = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!currentVideoSrc) return;
    try {
      await navigator.clipboard.writeText(currentVideoSrc);
      setIsMenuOpen(false);
      showToast("Video link copied");
    } catch (err) {
      console.error("Failed to copy video link:", err);
    }
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!currentVideoSrc) return;

    setIsMenuOpen(false);

    let absoluteUrl = currentVideoSrc;
    try {
      absoluteUrl = new URL(currentVideoSrc, window.location.href).href;
    } catch {
      absoluteUrl = currentVideoSrc;
    }

    const shareTitle = displayName ? `${displayName}'s Profile Video` : "Profile Video";

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: shareTitle,
          url: absoluteUrl,
        });
        return;
      } catch (err: any) {
        if (err?.name === "AbortError" || err?.name === "NotAllowedError") return;
        console.error("Share error:", err);
      }
    } else {
      showToast("Share not supported on this browser");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[99999] w-screen h-screen overflow-hidden bg-black/95 flex items-center justify-center p-2 sm:p-4 select-none"
      onClick={() => {
        setIsMenuOpen(false);
        setIsSettingsOpen(false);
      }}
    >
      {/* Synced Ambient Blurred Video / YouTube Background */}
      {!hasError && currentVideoSrc && (
        youTubeId ? (
          <img
            src={`https://img.youtube.com/vi/${youTubeId}/maxresdefault.jpg`}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover blur-3xl opacity-30 scale-125 pointer-events-none transition-all duration-500"
          />
        ) : (
          <video
            ref={bgVideoRef}
            src={currentVideoSrc}
            autoPlay={autoPlay}
            loop={loop}
            muted
            playsInline
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover blur-3xl opacity-30 scale-125 pointer-events-none transition-all duration-500"
          />
        )
      )}

      {/* Top Floating Controls */}
      <div
        className="absolute top-4 right-4 sm:top-5 sm:right-5 z-50 flex items-center gap-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 3-Dots More Options Button */}
        {currentVideoSrc && !hasError && (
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

            {/* Compact Dropdown Menu Popup */}
            {isMenuOpen && (
              <div
                className="absolute right-0 mt-1 w-44 bg-zinc-900/75 border border-white/15 rounded-xl shadow-2xl p-1 backdrop-blur-2xl animate-in fade-in duration-150 z-[100000] flex flex-col gap-0.5"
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
          aria-label="Close video player"
          title="Close"
        >
          <X className="w-5 h-5 pointer-events-none" />
        </button>
      </div>

      {/* Main Custom Video Player Box */}
      <div
        className="relative z-10 flex flex-col items-center justify-center cursor-pointer select-none max-w-full max-h-full"
        onClick={(e) => {
          e.stopPropagation();
          if (isMenuOpen || isSettingsOpen) {
            setIsMenuOpen(false);
            setIsSettingsOpen(false);
            return;
          }
          togglePlay();
        }}
      >
        {!hasError && currentVideoSrc ? (
          youTubeId ? (
            <div
              ref={playerContainerRef}
              className="relative w-[90vw] max-w-4xl h-[55vh] max-h-[700px] rounded-2xl border border-white/10 shadow-2xl overflow-hidden bg-black"
            >
              <iframe
                src={`https://www.youtube.com/embed/${youTubeId}?autoplay=1&enablejsapi=1&rel=0&modestbranding=1`}
                title={displayName || "YouTube video player"}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="w-full h-full border-0 rounded-2xl"
              />
            </div>
          ) : (
            <div
              ref={playerContainerRef}
              style={containerStyle}
              className={`relative group bg-black flex items-center justify-center overflow-hidden [&:fullscreen]:w-screen [&:fullscreen]:h-screen [&:fullscreen]:max-w-none [&:fullscreen]:max-h-none [&:fullscreen]:border-none [&:fullscreen]:border-0 [&:fullscreen]:rounded-none [&:fullscreen]:shadow-none [&:-webkit-full-screen]:w-screen [&:-webkit-full-screen]:h-screen [&:-webkit-full-screen]:max-w-none [&:-webkit-full-screen]:max-h-none [&:-webkit-full-screen]:border-none [&:-webkit-full-screen]:border-0 [&:-webkit-full-screen]:rounded-none [&:-webkit-full-screen]:shadow-none ${
                isFullscreen
                  ? "w-screen h-screen max-w-full max-h-full rounded-none border-0 border-none outline-none shadow-none"
                  : "rounded-2xl border border-white/10 shadow-2xl"
              }`}
            >
              <video
                ref={videoRef}
                src={currentVideoSrc}
                autoPlay={autoPlay}
                loop={loop}
                muted={isMuted}
                playsInline
                autopictureinpicture="true"
                onPlay={handleMainPlay}
                onPause={handleMainPause}
                onSeeking={handleMainTimeUpdate}
                onSeeked={handleMainTimeUpdate}
                onTimeUpdate={handleMainTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onError={() => setHasError(true)}
                className={`object-contain cursor-pointer w-full h-full ${
                  isFullscreen ? "rounded-none border-0 border-none outline-none" : "rounded-2xl"
                }`}
              />

              {/* Clean Centered Play/Pause Media State Indicator (Instant Show, Smooth 500ms Fade-Out) */}
              {overlayIcon && (
                <div
                  className={`absolute inset-0 flex items-center justify-center pointer-events-none transform ${
                    isOverlayVisible
                      ? "opacity-100 scale-100 transition-none"
                      : "opacity-0 scale-90 transition-all duration-500 ease-out"
                  }`}
                >
                  {overlayIcon === "play" ? (
                    <Play className="w-12 h-12 sm:w-14 sm:h-14 fill-white text-white translate-x-0.5" />
                  ) : (
                    <Pause className="w-12 h-12 sm:w-14 sm:h-14 fill-white text-white" />
                  )}
                </div>
              )}

              {/* Bottom Controls Overlay with Theme Accent Progress Bar */}
            <div
              className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/90 via-black/50 to-transparent flex flex-col gap-2 transition-opacity duration-300 opacity-95 group-hover:opacity-100 z-20"
              onClick={(e) => {
                e.stopPropagation();
                if (isMenuOpen || isSettingsOpen) {
                  setIsMenuOpen(false);
                  setIsSettingsOpen(false);
                }
              }}
            >
              {/* Progress Bar Container */}
              <div className="relative w-full flex items-center group/progress cursor-pointer py-1">
                {/* Track background */}
                <div className="w-full h-1 bg-white/20 rounded-full overflow-hidden">
                  {/* Filled progress bar using Theme Accent Color (#1D4ED8) */}
                  <div
                    className="h-full bg-[#1D4ED8] rounded-full"
                    style={{
                      width: `${progressPercent}%`,
                    }}
                  />
                </div>

                {/* Scrubber Knob / Handle */}
                {duration > 0 && (
                  <div
                    className={`absolute w-3 h-3 bg-[#1D4ED8] rounded-full transform -translate-x-1/2 pointer-events-none transition-opacity duration-150 ${
                      isSeeking ? "opacity-100 scale-110" : "opacity-0 group-hover/progress:opacity-100"
                    }`}
                    style={{
                      left: `${progressPercent}%`,
                    }}
                  />
                )}

                {/* Range Input for Dragging & Seeking */}
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.01}
                  value={displayTime}
                  onInput={handleSeekChange}
                  onChange={handleSeekChange}
                  onMouseDown={handleSeekStart}
                  onMouseUp={handleSeekEnd}
                  onTouchStart={handleSeekStart}
                  onTouchEnd={handleSeekEnd}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer accent-[#1D4ED8]"
                  title="Seek video"
                  aria-label="Video progress"
                />
              </div>

              {/* Control Buttons & Time Indicator */}
              <div className="flex items-center justify-between text-xs text-white/90 font-medium px-1">
                <div className="flex items-center gap-3">
                  {/* Play/Pause Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isMenuOpen || isSettingsOpen) {
                        setIsMenuOpen(false);
                        setIsSettingsOpen(false);
                        return;
                      }
                      togglePlay();
                    }}
                    className="p-1 text-zinc-300 hover:text-white transition-colors cursor-pointer focus:outline-none"
                    title={isPlaying ? "Pause (Space)" : "Play (Space)"}
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current translate-x-0.5" />
                    )}
                  </button>

                  {/* Volume Control with Hover Slider (YouTube/Netflix Style) */}
                  <div
                    className="relative flex items-center group/volume"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Mute/Unmute Icon Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleMute();
                      }}
                      className="p-1 text-zinc-300 hover:text-white transition-colors cursor-pointer focus:outline-none"
                      title={isMuted || volume === 0 ? "Unmute (M)" : "Mute (M)"}
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-red-400 hover:text-red-300" />
                      ) : volume <= 0.3 ? (
                        <Volume className="w-4 h-4 sm:w-5 sm:h-5" />
                      ) : volume <= 0.7 ? (
                        <Volume1 className="w-4 h-4 sm:w-5 sm:h-5" />
                      ) : (
                        <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
                      )}
                    </button>

                    {/* Smooth Horizontal Slide-Out Volume Slider */}
                    <div className="w-0 group-hover/volume:w-20 sm:group-hover/volume:w-24 transition-all duration-200 overflow-hidden flex items-center">
                      <div className="relative w-full flex items-center cursor-pointer py-1 px-1.5">
                        {/* Volume Track Background */}
                        <div className="w-full h-1 bg-white/20 rounded-full overflow-hidden">
                          {/* Filled Volume Level Bar */}
                          <div
                            className="h-full bg-white rounded-full"
                            style={{ width: `${isMuted ? 0 : volume * 100}%` }}
                          />
                        </div>

                        {/* White Circular Scrubber Knob / Dot (Visible only on hover & perfectly padded) */}
                        <div
                          className="absolute w-2.5 h-2.5 bg-white rounded-full transform -translate-x-1/2 pointer-events-none shadow-md transition-opacity duration-150 opacity-0 group-hover/volume:opacity-100"
                          style={{
                            left: `calc(6px + (${isMuted ? 0 : volume} * (100% - 12px)))`,
                          }}
                        />

                        {/* Range Input for Dragging Volume */}
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.01}
                          value={isMuted ? 0 : volume}
                          onChange={handleVolumeChange}
                          onInput={handleVolumeChange}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer accent-white"
                          title={`Volume: ${Math.round((isMuted ? 0 : volume) * 100)}%`}
                          aria-label="Volume slider"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Current Time / Total Duration */}
                  <span className="text-[11px] sm:text-xs text-zinc-300 font-mono tracking-tight select-none">
                    {formatTime(displayTime)} / {formatTime(duration)}
                  </span>
                </div>

                {/* Right Controls: Settings & Fullscreen Buttons */}
                <div className="flex items-center gap-1.5">
                  {/* Settings Button & Dropdown Popup Menu */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMenuOpen(false);
                        setIsSettingsOpen((prev) => !prev);
                        setSettingsSubmenu("main");
                      }}
                      className="p-1 text-zinc-300 hover:text-white transition-colors cursor-pointer focus:outline-none"
                      title="Settings"
                    >
                      <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>

                    {/* Settings Dropdown Popup Menu */}
                    {isSettingsOpen && (
                      <div
                        className="absolute right-0 bottom-8 w-52 bg-zinc-900/75 border border-white/15 rounded-xl shadow-2xl p-1 backdrop-blur-2xl animate-in fade-in duration-150 z-[100000] text-xs text-zinc-200 flex flex-col gap-0.5 select-none"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* MAIN SETTINGS MENU */}
                        {settingsSubmenu === "main" && (
                          <>
                            {/* Playback Speed Option */}
                            <button
                              type="button"
                              onClick={() => setSettingsSubmenu("speed")}
                              className="w-full flex items-center justify-between px-2.5 py-1.5 hover:bg-white/10 rounded-md transition-colors cursor-pointer text-left font-medium"
                            >
                              <div className="flex items-center gap-2">
                                <Gauge className="w-4 h-4 text-zinc-400" />
                                <span>Playback Speed</span>
                              </div>
                              <div className="flex items-center gap-1 text-zinc-400 font-normal">
                                <span>{playbackRate === 1 ? "Normal" : `${playbackRate}x`}</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </div>
                            </button>

                            {/* Mini Player Option */}
                            <button
                              type="button"
                              onClick={() => {
                                togglePiP();
                                setIsSettingsOpen(false);
                              }}
                              className="w-full flex items-center justify-between px-2.5 py-1.5 hover:bg-white/10 rounded-md transition-colors cursor-pointer text-left font-medium"
                            >
                              <div className="flex items-center gap-2">
                                <PictureInPicture2 className="w-4 h-4 text-zinc-400" />
                                <span>Mini Player</span>
                              </div>
                              <span className={`text-[11px] font-semibold ${isPiP ? "text-[#1D4ED8]" : "text-zinc-500"}`}>
                                {isPiP ? "On" : "Off"}
                              </span>
                            </button>
                          </>
                        )}

                        {/* PLAYBACK SPEED SUBMENU */}
                        {settingsSubmenu === "speed" && (
                          <>
                            <button
                              type="button"
                              onClick={() => setSettingsSubmenu("main")}
                              className="w-full flex items-center gap-2 px-2.5 py-1 text-zinc-400 hover:text-white rounded-md hover:bg-white/10 border-b border-white/10 pb-1 mb-0.5 font-medium cursor-pointer"
                            >
                              <ChevronLeft className="w-4 h-4" />
                              <span>Playback Speed</span>
                            </button>
                            <div className="flex flex-col gap-0.5">
                              {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                                <button
                                  key={rate}
                                  type="button"
                                  onClick={() => changePlaybackRate(rate)}
                                  className="w-full flex items-center justify-between px-2.5 py-1 hover:bg-white/10 rounded-md transition-colors cursor-pointer text-left font-medium"
                                >
                                  <span>{rate === 1 ? "Normal (1x)" : `${rate}x`}</span>
                                  {playbackRate === rate && <Check className="w-3.5 h-3.5 text-[#1D4ED8]" />}
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Fullscreen Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFullscreen();
                    }}
                    className="p-1 text-zinc-300 hover:text-white transition-colors cursor-pointer focus:outline-none"
                    title={isFullscreen ? "Exit Fullscreen (F)" : "Fullscreen (F)"}
                  >
                    {isFullscreen ? (
                      <Shrink className="w-4 h-4 sm:w-5 sm:h-5" />
                    ) : (
                      <Expand className="w-4 h-4 sm:w-5 sm:h-5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      ) : (
          <div className="relative z-10 w-64 h-64 sm:w-80 sm:h-80 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col items-center justify-center text-zinc-400 shadow-2xl p-6 text-center space-y-3">
            <Video className="w-20 h-20 text-zinc-600" />
            <p className="text-sm text-zinc-400 font-medium">Video player unavailable</p>
          </div>
        )}
      </div>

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

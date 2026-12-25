"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter, useParams } from "next/navigation";
import {
  LayoutDashboard,
  Database,
  Settings,
  Bell,
  ArrowLeft,
  UserCircle,
  LogOut,
  ChevronUp,
  X,
  Code,
  Terminal,
  Cpu,
  Plus,
  Folder,
  Users,
  Package,
  ShoppingCart,
  AlertTriangle,
  Clock,
} from "lucide-react";
import { playClockTickSound } from "@/public/audios/clockSound";
import { playNotificationSound } from "@/public/audios/notificationChimeSound";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
// @ts-ignore
import { collection, query, where, getDocs, doc, getDoc, onSnapshot, deleteDoc } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";
import ImageProfileIconView, {
  formatGooglePhotoUrl,
  isPinterestPinPageUrl,
  resolvePinterestPinUrl,
} from "@/lib/Account_Avatar";
import ImageProjectIconView, {
  isValidImageUrl,
  isVideoUrl,
  formatImageUrl,
  detectImageUrl,
} from "@/lib/Project_Icon";
import ProjectNotFound from "@/components/dashboard/projects/ProjectNotFound";

function SlidingDigit({ digit }: { digit: string }) {
  const [prevDigit, setPrevDigit] = useState(digit);
  const [animating, setAnimating] = useState(false);
  const [direction, setDirection] = useState<"down" | "up">("down");

  useEffect(() => {
    if (digit !== prevDigit) {
      const prevNum = parseInt(prevDigit, 10);
      const currNum = parseInt(digit, 10);
      if (!isNaN(prevNum) && !isNaN(currNum)) {
        if (currNum < prevNum || (prevNum === 0 && currNum === 9)) {
          setDirection("down");
        } else {
          setDirection("up");
        }
      } else {
        setDirection("down");
      }
      setAnimating(true);
      const timer = setTimeout(() => {
        setPrevDigit(digit);
        setAnimating(false);
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [digit, prevDigit]);

  const isDown = direction === "down";

  return (
    <span className="relative inline-flex h-[1.3em] w-[0.65em] items-center justify-center overflow-hidden align-middle">
      {animating && (
        <span
          className="absolute inset-0 flex items-center justify-center font-bold text-red-400"
          style={{
            animation: isDown
              ? "slideOutDown 250ms ease-out forwards"
              : "slideOutUp 250ms ease-out forwards",
          }}
        >
          {prevDigit}
        </span>
      )}
      <span
        key={digit}
        className="flex items-center justify-center font-bold text-red-400"
        style={
          animating
            ? {
                animation: isDown
                  ? "slideInFromTop 250ms ease-out forwards"
                  : "slideInFromBottom 250ms ease-out forwards",
              }
            : undefined
        }
      >
        {digit}
      </span>
    </span>
  );
}

function SlidingNumber({ value, padLength = 2 }: { value: number; padLength?: number }) {
  const str = String(value).padStart(padLength, "0");
  return (
    <span className="inline-flex items-center">
      {str.split("").map((d, i) => (
        <SlidingDigit key={i} digit={d} />
      ))}
    </span>
  );
}

export default function ProjectSidebar({ mobileOpen = false, onCloseMobile }: ProjectSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { setIsLoading } = useLoading();
  const params = useParams();

  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [isProjectViewerOpen, setIsProjectViewerOpen] = useState(false);
  const [viewerUser, setViewerUser] = useState<{ name?: string; photoURL?: string; username?: string }>({});

  // Extract raw project_id from URL params or fallback from pathname parsing
  let rawProjectId = (params?.project_id as string) || "";
  if (!rawProjectId && pathname) {
    const parts = pathname.split("/");
    const projIndex = parts.indexOf("projects");
    if (projIndex !== -1 && parts.length > projIndex + 1) {
      const nextSegment = parts[projIndex + 1];
      if (nextSegment && nextSegment !== "create_project" && nextSegment !== "create-project") {
        rawProjectId = nextSegment;
      }
    }
  }

  const getCachedProjectInfo = () => {
    if (!rawProjectId) return { projectName: "Project", iconUrl: "" };
    try {
      const cached = localStorage.getItem(`bengal_admin_project_${rawProjectId}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        return {
          projectName: parsed.projectName || rawProjectId.replace(/_/g, " "),
          iconUrl: parsed.iconUrl || "",
        };
      }
    } catch {}
    return {
      projectName: rawProjectId.replace(/_/g, " "),
      iconUrl: "",
    };
  };

  const [projectInfo, setProjectInfo] = useState<{ projectName: string; iconUrl: string }>(getCachedProjectInfo);
  const [projectIconError, setProjectIconError] = useState(false);

  useEffect(() => {
    setProjectIconError(false);
  }, [projectInfo.iconUrl]);

  const updateProjectInfo = (name: string, icon: string) => {
    const newInfo = {
      projectName: name || rawProjectId.replace(/_/g, " "),
      iconUrl: icon || "",
    };
    setProjectInfo(newInfo);
    try {
      localStorage.setItem(`bengal_admin_project_${rawProjectId}`, JSON.stringify(newInfo));
    } catch {}
  };

  const [controllers, setControllers] = useState<Array<{ id: string; name: string; path: string; iconUrl: string }>>([]);
  const [failedSidebarIcons, setFailedSidebarIcons] = useState<Record<string, boolean>>({});

  const [userProfile, setUserProfile] = useState<{ username: string; email: string; photoURL?: string; name?: string }>({
    username: "user",
    email: "",
    photoURL: "",
    name: "Admin User",
  });

  const [loading, setLoading] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(true);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [animateModal, setAnimateModal] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [useRawFallback, setUseRawFallback] = useState(false);
  const [modalAvatarError, setModalAvatarError] = useState(false);
  const [modalUseRawFallback, setModalUseRawFallback] = useState(false);
  const [resolvedPhotoURL, setResolvedPhotoURL] = useState<string>("");
  const [isResolvingPin, setIsResolvingPin] = useState(false);

  // Live deletion countdown timer & periodic blink alert state
  const [pendingDeletion, setPendingDeletion] = useState<{
    isPending: boolean;
    scheduledDeleteAt: string | null;
    username: string;
    targetDocId: string;
  }>({
    isPending: false,
    scheduledDeleteAt: null,
    username: "",
    targetDocId: "",
  });
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number } | null>(null);
  const [isBlinking, setIsBlinking] = useState(false);
  const [isProjectNotFound, setIsProjectNotFound] = useState(false);
  const wasBlinkingRef = useRef(false);
  const isPurgingRef = useRef(false);

  useEffect(() => {
    if (!pendingDeletion.isPending || !pendingDeletion.scheduledDeleteAt) {
      setTimeLeft(null);
      setIsBlinking(false);
      wasBlinkingRef.current = false;
      return;
    }

    const calculateTimeLeft = () => {
      const target = new Date(pendingDeletion.scheduledDeleteAt!).getTime();
      const now = Date.now();
      const diff = target - now;

      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        setIsBlinking(false);
        wasBlinkingRef.current = false;

        // Auto-purge project document from Firestore when countdown expires (00s)
        if (!isPurgingRef.current && pendingDeletion.username && pendingDeletion.targetDocId) {
          isPurgingRef.current = true;
          const uName = pendingDeletion.username;
          const tDocId = pendingDeletion.targetDocId;

          const controllerCollRef = collection(db, "users", uName, "projects", tDocId, "controller");
          getDocs(controllerCollRef)
            .then((colSnap) => {
              const deletePromises = colSnap.docs.map((docSnap) => deleteDoc(docSnap.ref));
              return Promise.all(deletePromises);
            })
            .then(() => {
              const projRef = doc(db, "users", uName, "projects", tDocId);
              return deleteDoc(projRef);
            })
            .catch((err) => {
              console.error("Auto purge error:", err);
              isPurgingRef.current = false;
            });
        }
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft({ days, hours, minutes, seconds });

      // Determine periodic blinking frequency based on remaining time
      const totalMinutesLeft = diff / (1000 * 60);
      let blinkIntervalMs: number | null = null;

      if (totalMinutesLeft <= 10) {
        blinkIntervalMs = 1 * 60 * 1000; // Inside 10 mins: Blink every 1 minute
      } else if (totalMinutesLeft <= 30) {
        blinkIntervalMs = 10 * 60 * 1000; // Inside 30 mins: Blink every 10 minutes
      } else if (totalMinutesLeft <= 180) {
        blinkIntervalMs = 30 * 60 * 1000; // Inside 3 hours: Blink every 30 minutes
      }

      let isNowBlinking = false;
      if (blinkIntervalMs !== null) {
        const remainder = diff % blinkIntervalMs;
        if (remainder <= 5000 || (blinkIntervalMs - remainder) <= 5000) {
          isNowBlinking = true;
        }
      }

      setIsBlinking(isNowBlinking);

      // Play audio feedback:
      if (diff > 0 && diff <= 3 * 60 * 1000) {
        // Remaining time <= 3 minutes: play second-by-second clock tick sound
        playClockTickSound();
      } else if (isNowBlinking) {
        // Remaining time > 3 minutes & inside 5-second blink cycle: play blink alert chime on every second of the 5-second window (5 times total)
        playBlinkAlertSound();
      }
    };

    calculateTimeLeft();
    const interval = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(interval);
  }, [pendingDeletion]);

  useEffect(() => {
    setAvatarError(false);
    setUseRawFallback(false);
    setModalAvatarError(false);
    setModalUseRawFallback(false);
    if (userProfile?.photoURL && isPinterestPinPageUrl(userProfile.photoURL)) {
      setIsResolvingPin(true);
      let isMounted = true;
      resolvePinterestPinUrl(userProfile.photoURL).then((directUrl) => {
        if (isMounted) {
          if (directUrl) setResolvedPhotoURL(directUrl);
          else setResolvedPhotoURL(userProfile.photoURL);
          setIsResolvingPin(false);
        }
      });
      return () => {
        isMounted = false;
      };
    } else {
      setIsResolvingPin(false);
      setResolvedPhotoURL(userProfile?.photoURL || "");
    }
  }, [userProfile?.photoURL]);

  useEffect(() => {
    setAvatarError(false);
    setUseRawFallback(false);
    setModalAvatarError(false);
    setModalUseRawFallback(false);
  }, [resolvedPhotoURL]);

  const profileRef = useRef<HTMLDivElement>(null);
  const lastToggleTime = useRef(0);
  const prevMobileOpen = useRef(mobileOpen);

  const getDisplayIconUrl = (rawUrl: string, colorHex: string = "999999") => {
    if (!rawUrl) return "";
    let url = rawUrl.trim();
    if (url.includes("api.iconify.design")) {
      url = url.replace(/api\.iconify\.design\/([^:]+):(.+)/, "api.iconify.design/$1/$2");
      url = url.replace(/([?&])color=[^&]*/g, "");
      const separator = url.includes("?") ? "&" : "?";
      url = `${url}${separator}color=%23${colorHex}`;
      if (!url.includes("width=")) {
        url = `${url}&width=24&height=24`;
      }
    }
    return url;
  };

  useEffect(() => {
    let unsubUser: (() => void) | null = null;

    const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
      if (currentUser) {
        try {
          let uName = currentUser.email?.split("@")[0] || "user";
          let photo = currentUser.photoURL || "";
          let name = currentUser.displayName || "";

          setUserProfile({
            username: uName,
            email: currentUser.email || "",
            photoURL: photo,
            name: name || uName,
          });

          const q = query(collection(db, "users"), where("uid", "==", currentUser.uid));

          unsubUser = onSnapshot(q, async (snapshot: any) => {
            if (!snapshot.empty) {
              const userData = snapshot.docs[0].data();
              if (userData.username) uName = userData.username;
              if (userData.name) name = userData.name;

              const candidates = [
                userData.photoURL,
                userData.photoUrl,
                userData.photo_url,
                userData.photo,
                userData.avatar,
                userData.image,
                userData.profileImage,
                userData.profile_image,
                userData.userImage,
                currentUser.photoURL,
              ];
              const validPhoto = candidates.find((c) => isValidImageUrl(c)) || "";
              if (validPhoto) photo = validPhoto;
            }

            setUserProfile({
              username: uName,
              email: currentUser.email || "",
              photoURL: photo,
              name: name || uName,
            });
          }, (err: any) => {
            console.error("Error watching user profile in ProjectSidebar:", err);
          });
        } catch (err) {
          console.error("Error fetching user data in ProjectSidebar:", err);
        }
      }
    });

    return () => {
      unsubscribe();
      if (unsubUser) unsubUser();
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    let unsubProjDoc: (() => void) | null = null;
    let unsubControllers: (() => void) | null = null;
    let unsubscribeAuth: (() => void) | null = null;

    if (!rawProjectId || rawProjectId === "create_project") {
      setLoading(false);
      setIsLoading(false);
      return;
    }

    unsubscribeAuth = auth.onAuthStateChanged(async (currentUser) => {
      if (currentUser && isMounted) {
        try {
          let uName = currentUser.email?.split("@")[0] || "user";
          const q = query(collection(db, "users"), where("uid", "==", currentUser.uid));
          const querySnapshot = await getDocs(q);
          if (!querySnapshot.empty) {
            const userData = querySnapshot.docs[0].data();
            if (userData.username) uName = userData.username;
          }

          let targetDocId = rawProjectId;
          const projRef = doc(db, "users", uName, "projects", rawProjectId);
          const projSnap = await getDoc(projRef);

          if (projSnap.exists()) {
            if (isMounted) setIsProjectNotFound(false);
            targetDocId = projSnap.id;
            const data = projSnap.data();
            if (isMounted) {
              updateProjectInfo(
                data.projectName,
                detectImageUrl(data) || data.iconUrl || data.logoUrl || data.photoURL || data.icon || data.image || ""
              );
            }
          } else {
            const qProj = query(collection(db, "users", uName, "projects"), where("projectId", "==", rawProjectId));
            const qSnap = await getDocs(qProj);
            if (!qSnap.empty) {
              if (isMounted) setIsProjectNotFound(false);
              targetDocId = qSnap.docs[0].id;
              const data = qSnap.docs[0].data();
              if (isMounted) {
                updateProjectInfo(
                  data.projectName,
                  detectImageUrl(data) || data.iconUrl || data.logoUrl || data.photoURL || data.icon || data.image || ""
                );
              }
            } else {
              if (isMounted) {
                setIsProjectNotFound(true);
                setLoading(false);
                setIsLoading(false);
                return;
              }
            }
          }

          const actualProjRef = doc(db, "users", uName, "projects", targetDocId);
          unsubProjDoc = onSnapshot(actualProjRef, (docSnap) => {
            if (docSnap.exists() && isMounted) {
              setIsProjectNotFound(false);
              const data = docSnap.data();
              updateProjectInfo(
                data.projectName,
                detectImageUrl(data) || data.iconUrl || data.logoUrl || data.photoURL || data.icon || data.image || ""
              );
              if (data.isPendingDeletion && data.scheduledDeleteAt) {
                setPendingDeletion({
                  isPending: true,
                  scheduledDeleteAt: data.scheduledDeleteAt,
                  username: uName,
                  targetDocId: targetDocId,
                });
              } else {
                setPendingDeletion({
                  isPending: false,
                  scheduledDeleteAt: null,
                  username: "",
                  targetDocId: "",
                });
                isPurgingRef.current = false;
              }
            } else if (!docSnap.exists() && isMounted) {
              setIsProjectNotFound(true);
            }
          }, (err) => {
            console.error("Error watching project doc in sidebar:", err);
          });

          const controllerCollRef = collection(db, "users", uName, "projects", targetDocId, "controller");
          unsubControllers = onSnapshot(controllerCollRef, (colSnap: any) => {
            const items: any[] = [];
            colSnap.forEach((docSnap: any) => {
              const data = docSnap.data();
              items.push({
                id: docSnap.id,
                name: data.name || "",
                path: data.path || "",
                iconUrl: data.iconUrl || "",
              });
            });

            if (isMounted) {
              setControllers(items);
              setLoading(false);
              setIsLoading(false);
            }
          }, (err: any) => {
            console.error("Error watching controllers in ProjectSidebar:", err);
            if (isMounted) {
              setLoading(false);
              setIsLoading(false);
            }
          });
        } catch (err) {
          console.error("Error setting up project listener:", err);
          if (isMounted) {
            setLoading(false);
            setIsLoading(false);
          }
        }
      } else if (!currentUser && isMounted) {
        setLoading(false);
        setIsLoading(false);
      }
    });

    return () => {
      isMounted = false;
      if (unsubscribeAuth) unsubscribeAuth();
      if (unsubProjDoc) unsubProjDoc();
      if (unsubControllers) unsubControllers();
    };
  }, [rawProjectId]);

  // Smooth sign out modal open/close animation and scroll lock
  useEffect(() => {
    if (showSignOutConfirm) {
      setShowModal(true);
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
      const timer = setTimeout(() => setAnimateModal(true), 10);
      return () => clearTimeout(timer);
    } else {
      setAnimateModal(false);
      const timer = setTimeout(() => {
        setShowModal(false);
        document.body.style.overflow = "";
        document.documentElement.style.overflow = "";
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [showSignOutConfirm]);

  // Close profile menu automatically when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isMenuOpen]);

  // Close profile menu automatically when mobile sidebar closes & lock scroll when mobile sidebar is open
  useEffect(() => {
    if (prevMobileOpen.current && !mobileOpen) {
      setIsMenuOpen(false);
    }
    prevMobileOpen.current = mobileOpen;

    if (mobileOpen) {
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, [mobileOpen]);

  const handleToggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastToggleTime.current < 300) {
      return;
    }
    lastToggleTime.current = now;
    setIsMenuOpen((prev) => !prev);
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      router.replace("/");
    } catch (err) {
      console.error("Sign out error:", err);
    }
  };

  const projectOverviewHref = `/projects/${rawProjectId}/overview`;
  const projectAddControllerHref = `/projects/${rawProjectId}/add-controller`;
  const projectControllersListHref = `/projects/${rawProjectId}/add-controller/list`;
  const projectSettingsHref = `/projects/${rawProjectId}/settings/web-sdk`;
  const projectVerifySdkHref = `/projects/${rawProjectId}/settings/verify-sdk`;
  const projectNotificationHref = `/projects/${rawProjectId}/settings/notification`;
  const projectDangerZoneHref = `/projects/${rawProjectId}/settings/danger-zone`;

  const navItems: any[] = [
    {
      name: "Overview",
      href: projectOverviewHref,
      icon: LayoutDashboard,
    },
    {
      name: "Controllers",
      href: projectAddControllerHref,
      icon: Cpu,
    },
    ...controllers.map((ctrl) => {
      const controllerSlug = (ctrl.path || ctrl.name || "controller").trim().replace(/^\/+/, "");
      return {
        name: ctrl.name,
        href: `/projects/${rawProjectId}/${controllerSlug}`,
        iconUrl: ctrl.iconUrl,
        path: ctrl.path,
        id: ctrl.id,
        isCustomController: true,
      };
    }),
    {
      name: "Settings",
      icon: Settings,
      isDropdown: true,
      subItems: [
        {
          name: "Web SDK",
          href: projectSettingsHref,
          icon: Code,
        },
        {
          name: "Verify SDK",
          href: projectVerifySdkHref,
          icon: Terminal,
        },
        {
          name: "Notification",
          href: projectNotificationHref,
          icon: Bell,
        },
        {
          name: "Danger Zone",
          href: projectDangerZoneHref,
          icon: AlertTriangle,
          isDanger: true,
        },
      ],
    },
  ];

  const sidebarContent = (
    <div
      className={`w-64 flex flex-col h-[100dvh] md:h-screen p-4 justify-between rounded-r-2xl shadow-xl md:sticky md:top-0 transition-all duration-300 ${
        isBlinking
          ? "bg-red-950/85 border-r-2 border-red-500 shadow-[15px_0_50px_rgba(239,68,68,0.6)] animate-[pulse_1s_cubic-bezier(0.4,0,0.6,1)_infinite]"
          : pendingDeletion.isPending
          ? "bg-[#000000] border-r-2 border-red-900/80 shadow-lg"
          : "bg-[#000000] border-r border-zinc-800"
      }`}
    >
      {/* Top Section: Back Button, Project Header & Nav Links */}
      <div className="space-y-6 flex flex-col flex-1 min-h-0">
        {/* Back to Main Dashboard Button */}
        <div className="flex items-center justify-between px-1">
          {loading ? (
            <div className="w-32 h-5 bg-zinc-800/60 rounded animate-pulse"></div>
          ) : (
            <Link
              href="/dashboard"
              onClick={onCloseMobile}
              className="flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer group py-1"
            >
              <ArrowLeft className="w-4 h-4 text-zinc-400 group-hover:text-white transition-transform group-hover:-translate-x-0.5" />
              <span>Back to Dashboard</span>
            </Link>
          )}
          {mobileOpen && (
            <button
              onClick={onCloseMobile}
              className="md:hidden p-1.5 text-zinc-400 hover:text-white transition-colors cursor-pointer rounded-md"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Project Info Header */}
        {loading ? (
          <div className="flex items-center gap-3 px-1 py-1.5 animate-pulse">
            <div className="w-10 h-10 rounded bg-zinc-800 shrink-0"></div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="w-28 h-3.5 bg-zinc-800 rounded"></div>
              <div className="w-20 h-2.5 bg-zinc-800 rounded"></div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 px-1 py-1.5">
            {projectInfo.iconUrl && !projectIconError ? (
              isVideoUrl(projectInfo.iconUrl) ? (
                <video
                  src={projectInfo.iconUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  onClick={() => setIsProjectViewerOpen(true)}
                  className="w-10 h-10 rounded object-cover shrink-0 cursor-pointer hover:scale-105 transition-transform"
                  title="Click to view full icon"
                />
              ) : (
                <img
                  src={projectInfo.iconUrl.includes("api.iconify.design") ? getDisplayIconUrl(projectInfo.iconUrl, "ffffff") : formatImageUrl(projectInfo.iconUrl, 200)}
                  alt=""
                  onClick={() => {
                    setIsProjectViewerOpen(true);
                  }}
                  onError={() => setProjectIconError(true)}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 object-contain shrink-0 cursor-pointer hover:scale-105 transition-transform"
                  title="Click to view full icon"
                />
              )
            ) : (
              <div className="w-10 h-10 rounded bg-blue-600/20 flex items-center justify-center text-blue-400 font-bold text-base shrink-0">
                {projectInfo.projectName ? projectInfo.projectName.charAt(0).toUpperCase() : "P"}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-white truncate leading-tight">
                {projectInfo.projectName}
              </h3>
              <p className="text-[11px] text-zinc-400 font-mono truncate">
                {rawProjectId}
              </p>
            </div>
          </div>
        )}

        {/* Project Specific Nav Items */}
        <nav
          className="flex flex-col space-y-1 overflow-y-auto flex-1 pr-1 min-h-0 [&::-webkit-scrollbar]:w-[2px] [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-[#1D4ED8] [&::-webkit-scrollbar-thumb]:rounded-full"
          style={{ scrollbarWidth: "thin", scrollbarColor: "#1D4ED8 transparent" }}
        >
          {loading ? (
            <div className="space-y-2 py-2 animate-pulse">
              <div className="w-full h-8 bg-zinc-800/60 rounded-md"></div>
              <div className="w-full h-8 bg-zinc-800/40 rounded-md"></div>
              <div className="w-3/4 h-6 bg-zinc-800/20 rounded-md ml-4"></div>
            </div>
          ) : (
            navItems.map((item, itemIdx) => {
            const isActive = pathname === item.href || (item.name === "Controllers" && pathname?.includes("/add-controller"));
            const Icon = item.icon;

            if (item.isDropdown) {
              const hasActiveSub = item.subItems?.some((sub: any) => sub.href !== "#" && pathname === sub.href);

              return (
                <div key={`${item.name}-${itemIdx}`} className="space-y-1">
                  <button
                    onClick={() => setIsSettingsOpen((prev) => !prev)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer group ${
                      hasActiveSub
                        ? "bg-[#1D4ED8]/20 text-white"
                        : "text-[#999999] hover:bg-zinc-800 hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className={`w-4 h-4 transition-colors ${hasActiveSub ? "text-white" : "text-[#999999] group-hover:text-[#FFFFFF]"}`} />
                      <span>{item.name}</span>
                    </div>
                    <ChevronUp className={`w-4 h-4 text-zinc-400 transition-transform ${isSettingsOpen ? "" : "rotate-180"}`} />
                  </button>

                  <div className={`pl-6 space-y-2 overflow-hidden transition-all duration-300 ease-out ${isSettingsOpen ? "max-h-96 opacity-100 pt-1.5 overflow-y-auto" : "max-h-0 opacity-0 pt-0"}`}>
                    {item.subItems.map((sub: any, index: number) => {
                      const SubIcon = sub.icon;
                      const isSubActive = sub.href !== "#" && pathname === sub.href;
                      const isClickable = sub.href !== "#";
                      const isDanger = sub.isDanger || sub.name === "Danger Zone";
                      const subKey = `${sub.name}-${sub.id || index}-${index}`;

                      const itemContent = (
                        <div
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                            isDanger
                              ? isSubActive
                                ? "bg-red-600 text-white shadow-sm font-semibold"
                                : "text-red-400 group-hover:bg-red-500/10 group-hover:text-red-300"
                              : isSubActive
                              ? "bg-[#1D4ED8] text-white shadow-sm"
                              : "text-zinc-400 group-hover:bg-zinc-800 group-hover:text-white"
                          }`}
                        >
                          {SubIcon && (
                            <SubIcon
                              className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                                isDanger
                                  ? isSubActive
                                    ? "text-white"
                                    : "text-red-400 group-hover:text-red-300"
                                  : isSubActive
                                  ? "text-white"
                                  : "text-zinc-400 group-hover:text-white"
                              }`}
                            />
                          )}
                          <span className="truncate">{sub.name}</span>
                        </div>
                      );

                      if (isClickable) {
                        return (
                          <Link key={subKey} href={sub.href as any} onClick={onCloseMobile} className="block mb-2 group">
                            {itemContent}
                          </Link>
                        );
                      }

                      return <div key={subKey} className="mb-2 group">{itemContent}</div>;
                    })}
                  </div>
                </div>
              );
            }

            return (
              <Link
                key={`${item.id || item.name}-${itemIdx}`}
                href={item.href as any}
                onClick={onCloseMobile}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors group ${
                  isActive
                    ? "bg-[#1D4ED8] text-white shadow-sm"
                    : "text-[#999999] hover:bg-zinc-800 hover:text-[#FFFFFF]"
                }`}
              >
                {item.isCustomController ? (
                  item.iconUrl && !failedSidebarIcons[item.id] ? (
                    <span
                      aria-label={item.name}
                      className={`w-4 h-4 shrink-0 transition-colors inline-block ${
                        isActive
                          ? "bg-[#E0E0E0] group-hover:bg-[#FFFFFF]"
                          : "bg-[#999999] group-hover:bg-[#FFFFFF]"
                      }`}
                      style={{
                        maskImage: `url("${getDisplayIconUrl(item.iconUrl, "ffffff")}")`,
                        WebkitMaskImage: `url("${getDisplayIconUrl(item.iconUrl, "ffffff")}")`,
                        maskRepeat: "no-repeat",
                        WebkitMaskRepeat: "no-repeat",
                        maskPosition: "center",
                        WebkitMaskPosition: "center",
                        maskSize: "contain",
                        WebkitMaskSize: "contain",
                      }}
                    />
                  ) : item.path?.toLowerCase().includes("user") || item.name.toLowerCase().includes("user") ? (
                    <Users
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive
                          ? "text-[#E0E0E0] group-hover:text-[#FFFFFF]"
                          : "text-[#999999] group-hover:text-[#FFFFFF]"
                      }`}
                    />
                  ) : item.path?.toLowerCase().includes("product") || item.name.toLowerCase().includes("product") ? (
                    <Package
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive
                          ? "text-[#E0E0E0] group-hover:text-[#FFFFFF]"
                          : "text-[#999999] group-hover:text-[#FFFFFF]"
                      }`}
                    />
                  ) : item.path?.toLowerCase().includes("order") || item.name.toLowerCase().includes("order") ? (
                    <ShoppingCart
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive
                          ? "text-[#E0E0E0] group-hover:text-[#FFFFFF]"
                          : "text-[#999999] group-hover:text-[#FFFFFF]"
                      }`}
                    />
                  ) : (
                    <Folder
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive
                          ? "text-[#E0E0E0] group-hover:text-[#FFFFFF]"
                          : "text-[#999999] group-hover:text-[#FFFFFF]"
                      }`}
                    />
                  )
                ) : Icon ? (
                  <Icon
                    className={`w-4 h-4 transition-colors ${
                      isActive
                        ? "text-[#E0E0E0] group-hover:text-[#FFFFFF]"
                        : "text-[#999999] group-hover:text-[#FFFFFF]"
                    }`}
                  />
                ) : null}
                <span className="truncate">{item.name}</span>
              </Link>
            );
          })
          )}
        </nav>

        {/* Live Scheduled Project Deletion Countdown Badge */}
        {pendingDeletion.isPending && timeLeft && (
          <div className="mt-1 mb-3 p-2.5 rounded-lg bg-red-950/60 border border-red-900/80 shadow-lg text-left space-y-1.5 transition-all">
            <style>{`
              @keyframes slideOutDown {
                0% { transform: translateY(0); opacity: 1; }
                100% { transform: translateY(100%); opacity: 0; }
              }
              @keyframes slideInFromTop {
                0% { transform: translateY(-100%); opacity: 0; }
                100% { transform: translateY(0); opacity: 1; }
              }
              @keyframes slideOutUp {
                0% { transform: translateY(0); opacity: 1; }
                100% { transform: translateY(-100%); opacity: 0; }
              }
              @keyframes slideInFromBottom {
                0% { transform: translateY(100%); opacity: 0; }
                100% { transform: translateY(0); opacity: 1; }
              }
            `}</style>
            <div className="flex items-center justify-between text-red-400 font-bold text-[11px] uppercase tracking-wider">
              <div className="flex items-center gap-1.5 text-red-400">
                <Clock className="w-3.5 h-3.5 shrink-0 animate-[spin_4s_linear_infinite] text-current" />
                <span>Project Deletion Pending</span>
              </div>
            </div>
            <div className="font-mono text-xs font-bold text-white tracking-wide bg-zinc-950/90 border border-zinc-800 rounded px-2.5 py-1.5 flex items-center justify-between shadow-inner">
              <div className="flex items-baseline gap-0.5 text-red-400">
                <SlidingNumber value={timeLeft.days} padLength={1} />
                <span className="text-zinc-500 font-normal text-[10px] pr-1">d</span>
              </div>
              <div className="flex items-baseline gap-0.5 text-red-400">
                <SlidingNumber value={timeLeft.hours} padLength={2} />
                <span className="text-zinc-500 font-normal text-[10px] pr-1">h</span>
              </div>
              <div className="flex items-baseline gap-0.5 text-red-400">
                <SlidingNumber value={timeLeft.minutes} padLength={2} />
                <span className="text-zinc-500 font-normal text-[10px] pr-1">m</span>
              </div>
              <div className="flex items-baseline gap-0.5 text-red-400">
                <SlidingNumber value={timeLeft.seconds} padLength={2} />
                <span className="text-zinc-500 font-normal text-[10px]">s</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Section: User Profile & Sign Out */}
      <div ref={profileRef} className="relative pt-4 border-t border-zinc-800 shrink-0">
        {loading ? (
          <div className="w-full flex items-center justify-between p-2 rounded-md bg-zinc-900/50 border border-zinc-800 animate-pulse">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-zinc-800"></div>
              <div className="space-y-1.5">
                <div className="w-24 h-3 bg-zinc-800 rounded"></div>
                <div className="w-16 h-2.5 bg-zinc-800 rounded"></div>
              </div>
            </div>
            <div className="w-4 h-4 bg-zinc-800 rounded"></div>
          </div>
        ) : (
          <button
            onClick={handleToggleMenu}
            className={`w-full flex items-center justify-between p-2 rounded-md transition-colors cursor-pointer group ${
              isMenuOpen ? "bg-zinc-800 text-white" : "hover:bg-zinc-800/80 text-zinc-300"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setViewerUser({
                    name: userProfile.name || userProfile.username,
                    username: userProfile.username,
                    photoURL: resolvedPhotoURL || userProfile.photoURL,
                  });
                  setIsViewerOpen(true);
                }}
                className="cursor-pointer hover:opacity-80 transition-opacity shrink-0"
                title="Click to view full icon"
              >
                {isResolvingPin ? (
                  <div className="w-9 h-9 rounded-full bg-zinc-800 border border-zinc-700 animate-pulse shrink-0" />
                ) : !avatarError && isValidImageUrl(resolvedPhotoURL || userProfile.photoURL) ? (
                  isVideoUrl(resolvedPhotoURL || userProfile.photoURL) ? (
                    <video
                      src={resolvedPhotoURL || userProfile.photoURL}
                      autoPlay
                      loop
                      muted
                      playsInline
                      title="Click to view video"
                      onError={() => setAvatarError(true)}
                      className="w-9 h-9 rounded-full object-cover border border-zinc-700 shrink-0 pointer-events-none"
                    />
                  ) : (
                    <img
                      src={useRawFallback ? (resolvedPhotoURL || userProfile.photoURL) : formatGooglePhotoUrl(resolvedPhotoURL || userProfile.photoURL)}
                      alt={userProfile.name || "User"}
                      referrerPolicy="no-referrer"
                      onError={() => {
                        const activeP = resolvedPhotoURL || userProfile.photoURL;
                        if (!useRawFallback && formatGooglePhotoUrl(activeP) !== activeP) {
                          setUseRawFallback(true);
                        } else {
                          setAvatarError(true);
                        }
                      }}
                      className="w-9 h-9 rounded-full object-cover border border-zinc-700 shrink-0"
                    />
                  )
                ) : (
                  <div className="w-9 h-9 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-white text-xs font-bold select-none shrink-0">
                    {(userProfile.name?.[0] || userProfile.username?.[0] || "U").toUpperCase()}
                  </div>
                )}
              </div>
              <div className="min-w-0 text-left">
                <p className="text-xs font-bold text-white truncate leading-tight">
                  {userProfile.name || userProfile.username}
                </p>
                <p className="text-[11px] text-zinc-400 truncate">
                  {userProfile.email}
                </p>
              </div>
            </div>
            <ChevronUp className={`w-4 h-4 text-zinc-400 transition-transform ${isMenuOpen ? "" : "rotate-180"}`} />
          </button>
        )}

        {/* Profile Action Popup Menu attached on top of Sidebar Profile card */}
        <div
          className={`absolute z-50 bottom-full left-0 mb-2 w-full bg-zinc-900 border border-zinc-800 rounded-md p-1.5 shadow-2xl space-y-1 transform transition-all duration-300 ease-out ${
            isMenuOpen
              ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
              : "opacity-0 translate-y-2 scale-95 pointer-events-none"
          }`}
        >
          <Link
            href="/profile"
            onClick={(e) => {
              e.stopPropagation();
              setIsMenuOpen(false);
              onCloseMobile?.();
            }}
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
          >
            <UserCircle className="w-4 h-4 text-[#FFFFFF]" />
            <span>Profile</span>
          </Link>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsMenuOpen(false);
              setShowSignOutConfirm(true);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-red-400" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  if (isProjectNotFound) {
    return <ProjectNotFound projectId={rawProjectId} />;
  }

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      <div
        className={`fixed inset-0 z-40 bg-black/80 backdrop-blur-sm md:hidden transition-opacity duration-300 ease-in-out ${
          mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        onClick={onCloseMobile}
      />

      {/* Single Responsive Sidebar Instance */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-50 md:z-30 h-[100dvh] md:h-screen shrink-0 transform transition-transform duration-300 ease-out md:translate-x-0 ${
          mobileOpen ? "translate-x-0 pointer-events-auto" : "-translate-x-full pointer-events-none md:pointer-events-auto"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Sign Out Confirmation Modal */}
      {showModal && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md transition-opacity duration-300 ease-in-out ${
            animateModal ? "opacity-100" : "opacity-0"
          }`}
        >
          <div
            className={`w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-md p-6 shadow-2xl space-y-6 text-white text-center transform transition-all duration-300 ease-out ${
              animateModal ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-4 scale-95"
            }`}
          >
            {/* User Profile Info */}
            <div className="flex flex-col items-center space-y-3 pb-2 border-b border-zinc-800">
              <div
                onClick={() => {
                  setViewerUser({
                    name: userProfile.name || userProfile.username,
                    username: userProfile.username,
                    photoURL: resolvedPhotoURL || userProfile.photoURL,
                  });
                  setIsViewerOpen(true);
                }}
                className="cursor-pointer hover:opacity-80 transition-opacity"
                title="Click to view full icon"
              >
                {!modalAvatarError && isValidImageUrl(resolvedPhotoURL || userProfile.photoURL) ? (
                  isVideoUrl(resolvedPhotoURL || userProfile.photoURL) ? (
                    <video
                      src={resolvedPhotoURL || userProfile.photoURL}
                      autoPlay
                      loop
                      muted
                      playsInline
                      title="Click to view video"
                      onError={() => setModalAvatarError(true)}
                      className="w-16 h-16 rounded-full object-cover border-2 border-zinc-700 shadow-md pointer-events-none"
                    />
                  ) : (
                    <img
                      src={modalUseRawFallback ? (resolvedPhotoURL || userProfile.photoURL) : formatGooglePhotoUrl(resolvedPhotoURL || userProfile.photoURL)}
                      alt={userProfile.name || "User"}
                      referrerPolicy="no-referrer"
                      onError={() => {
                        const activeP = resolvedPhotoURL || userProfile.photoURL;
                        if (!modalUseRawFallback && formatGooglePhotoUrl(activeP) !== activeP) {
                          setModalUseRawFallback(true);
                        } else {
                          setModalAvatarError(true);
                        }
                      }}
                      className="w-16 h-16 rounded-full object-cover border-2 border-zinc-700 shadow-md"
                    />
                  )
                ) : (
                  <div className="w-16 h-16 rounded-full bg-zinc-800 border-2 border-zinc-700 flex items-center justify-center text-white text-xl font-bold select-none shadow-md">
                    {(userProfile.name?.[0] || userProfile.username?.[0] || "U").toUpperCase()}
                  </div>
                )}
              </div>
              <div className="space-y-0.5 text-center">
                <h4 className="text-base font-semibold text-white">{userProfile.name || userProfile.username}</h4>
                <p className="text-xs font-mono text-zinc-400">@{userProfile.username}</p>
                <p className="text-xs text-zinc-400 truncate max-w-[260px]">{userProfile.email}</p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xl font-bold tracking-tight text-white">Sign out of Bengal Admin?</h3>
              <p className="text-sm text-zinc-400">
                Are you sure you want to sign out? You will need to sign in again to access your dashboard.
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setShowSignOutConfirm(false)}
                className="flex-1 px-4 py-2.5 rounded-md text-sm font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  setShowSignOutConfirm(false);
                  await handleSignOut();
                }}
                className="flex-1 px-4 py-2.5 rounded-md text-sm font-medium bg-red-600 hover:bg-red-500 text-white transition-colors shadow-lg cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Profile Icon Viewer Modal */}
      <ImageProfileIconView
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        imageUrl={viewerUser?.photoURL}
        name={viewerUser?.name}
        username={viewerUser?.username}
      />

      {/* Project Icon Viewer Modal */}
      <ImageProjectIconView
        isOpen={isProjectViewerOpen}
        onClose={() => setIsProjectViewerOpen(false)}
        iconUrl={projectInfo.iconUrl}
        projectName={projectInfo.projectName}
      />
    </>
  );
}

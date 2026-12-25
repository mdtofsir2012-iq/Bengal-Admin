"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, UserCircle, LogOut, ChevronUp, X, Folder, FolderPlus } from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
// @ts-ignore
import { collection, query, where, getDocs, doc, getDoc, onSnapshot } from "firebase/firestore";
import ProjectSidebar from "./projects/ProjectSidebar";
import { useLoading } from "@/components/dashboard/LoadingContext";
import ImageProfileIconView, {
  formatGooglePhotoUrl,
  isPinterestPinPageUrl,
  resolvePinterestPinUrl,
} from "@/lib/Account_Avatar";
import {
  isValidImageUrl,
  isVideoUrl,
  formatImageUrl,
} from "@/lib/Project_Icon";

function MainSidebar({ mobileOpen = false, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { setIsLoading } = useLoading();

  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewerUser, setViewerUser] = useState<{ name?: string; photoURL?: string; username?: string }>({});

  const [currentUser, setCurrentUser] = useState<any>({
    name: "Admin User",
    username: "user",
    photoURL: "",
  });
  const [userProjects, setUserProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [animateModal, setAnimateModal] = useState(false);
  const [isProjectsOpen, setIsProjectsOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [useRawFallback, setUseRawFallback] = useState(false);
  const [modalAvatarError, setModalAvatarError] = useState(false);
  const [modalUseRawFallback, setModalUseRawFallback] = useState(false);
  const [resolvedPhotoURL, setResolvedPhotoURL] = useState<string>("");
  const [isResolvingPin, setIsResolvingPin] = useState(false);

  useEffect(() => {
    setAvatarError(false);
    setUseRawFallback(false);
    setModalAvatarError(false);
    setModalUseRawFallback(false);
    if (currentUser?.photoURL && isPinterestPinPageUrl(currentUser.photoURL)) {
      setIsResolvingPin(true);
      let isMounted = true;
      resolvePinterestPinUrl(currentUser.photoURL).then((directUrl) => {
        if (isMounted) {
          if (directUrl) setResolvedPhotoURL(directUrl);
          else setResolvedPhotoURL(currentUser.photoURL);
          setIsResolvingPin(false);
        }
      });
      return () => {
        isMounted = false;
      };
    } else {
      setIsResolvingPin(false);
      setResolvedPhotoURL(currentUser?.photoURL || "");
    }
  }, [currentUser?.photoURL]);

  useEffect(() => {
    setAvatarError(false);
    setUseRawFallback(false);
    setModalAvatarError(false);
    setModalUseRawFallback(false);
  }, [resolvedPhotoURL]);

  useEffect(() => {
    if (pathname?.startsWith("/projects")) {
      setIsProjectsOpen(true);
    }
  }, [pathname]);

  const profileRef = useRef<HTMLDivElement>(null);
  const lastToggleTime = useRef(0);
  const prevMobileOpen = useRef(mobileOpen);

  const handleToggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastToggleTime.current < 300) {
      return;
    }
    lastToggleTime.current = now;
    setIsMenuOpen((prev) => !prev);
  };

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

  useEffect(() => {
    let unsubProjects: (() => void) | null = null;
    let unsubUserDoc: (() => void) | null = null;
    let isMounted = true;

    const unsubscribeAuth = auth.onAuthStateChanged(async (user: any) => {
      if (!user) {
        if (!isMounted) return;
        setCurrentUser({
          name: "Demo Admin",
          username: "demoadmin",
          photoURL: "",
          email: "demo@bengaladmin.com",
        });
        setUserProjects([]);
        setLoading(false);
        setIsLoading(false);
        return;
      }

      let username = user.email?.split("@")[0] || "user";
      let name = user.displayName || "Admin User";
      let photoURL = user.photoURL || "";
      let email = user.email || "";

      if (isMounted) {
        setCurrentUser({ name, username, photoURL, email });
      }

      try {
        const q = query(collection(db, "users"), where("uid", "==", user.uid));
        unsubUserDoc = onSnapshot(q, (snapshot: any) => {
          if (!isMounted) return;
          if (!snapshot.empty) {
            const docData = snapshot.docs[0].data();
            if (docData.username) username = docData.username;
            if (docData.name) name = docData.name;
            if (docData.email) email = docData.email;

            const candidates = [
              docData.photoURL,
              docData.photoUrl,
              docData.photo_url,
              docData.photo,
              docData.avatar,
              docData.image,
              docData.profileImage,
              docData.profile_image,
              docData.userImage,
              user.photoURL,
            ];
            const validPhoto = candidates.find((c) => isValidImageUrl(c)) || "";
            if (validPhoto) photoURL = validPhoto;
          }

          if (isMounted) {
            setCurrentUser({ name, username, photoURL, email });
          }

          // Always ensure unsubProjects listens to the latest resolved username
          if (unsubProjects) {
            unsubProjects();
            unsubProjects = null;
          }
          const projectsRef = collection(db, "users", username, "projects");
          unsubProjects = onSnapshot(projectsRef, (projSnapshot: any) => {
            if (!isMounted) return;
            const list = projSnapshot.docs.map((d: any) => ({
              id: d.id,
              ...d.data(),
            }));
            setUserProjects(list);
            setLoading(false);
            setIsLoading(false);
          }, (err: any) => {
            console.error("Error fetching projects in Sidebar:", err);
            if (isMounted) {
              setLoading(false);
              setIsLoading(false);
            }
          });
        }, (err: any) => {
          console.error("Error watching user in Sidebar:", err);
          if (isMounted) {
            setLoading(false);
            setIsLoading(false);
          }
        });
      } catch (e) {
        console.error("Error fetching user data in Sidebar:", e);
        if (isMounted) {
          setCurrentUser({ name, username, photoURL, email });
          setLoading(false);
          setIsLoading(false);
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribeAuth();
      if (unsubUserDoc) unsubUserDoc();
      if (unsubProjects) unsubProjects();
    };
  }, []);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      router.replace("/");
    } catch (err) {
      console.error("Sign out error:", err);
    }
  };

  const navItems = [
    {
      name: "Dashboard",
      href: "/dashboard",
      icon: LayoutDashboard,
    },
    {
      name: "Projects",
      icon: Folder,
      isDropdown: true,
      subItems: [
        {
          name: "Create Project",
          href: "/projects/create-project",
          icon: FolderPlus,
        },
        ...userProjects.map((p: any) => ({
          name: p.projectName || p.id,
          href: `/projects/${p.projectId || p.id}/overview`,
          icon: null,
          iconUrl: p.iconUrl || null,
        })),
      ],
    },
  ];

  const isProfileActive = pathname === "/profile";

  const sidebarContent = (
    <div className="w-64 bg-[#000000] border-r border-zinc-800 flex flex-col h-[100dvh] md:h-screen p-4 justify-between rounded-r-2xl shadow-xl md:sticky md:top-0">
      {/* Top Section: Logo & Nav Links */}
      <div className="space-y-6 flex flex-col flex-1 min-h-0">
        <div className="flex items-center justify-between px-3 py-2 shrink-0">
          {loading ? (
            <div className="flex items-center gap-3 animate-pulse">
              <div className="w-8 h-8 bg-zinc-800 rounded-md"></div>
              <div className="w-28 h-5 bg-zinc-800/60 rounded"></div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <img
                src="/favicon.webp"
                alt="Bengal Admin Logo"
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                className="w-8 h-8 object-contain select-none"
              />
              <span className="text-lg font-bold text-white tracking-tight">Bengal Admin</span>
            </div>
          )}
          {/* Mobile Close Button */}
          {mobileOpen && (
            <button
              onClick={onCloseMobile}
              className="md:hidden p-1.5 text-zinc-400 hover:text-white transition-colors cursor-pointer rounded-md"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav
          className="flex flex-col space-y-1 overflow-y-auto flex-1 pr-1 min-h-0 [&::-webkit-scrollbar]:w-[2px] [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-[#1D4ED8] [&::-webkit-scrollbar-thumb]:rounded-full"
          style={{ scrollbarWidth: "thin", scrollbarColor: "#1D4ED8 transparent" }}
        >
          {loading ? (
            <div className="space-y-2 py-2 px-1 animate-pulse">
              <div className="w-full h-8 bg-zinc-800/60 rounded-md"></div>
              <div className="w-full h-8 bg-zinc-800/40 rounded-md"></div>
              <div className="w-3/4 h-6 bg-zinc-800/20 rounded-md ml-4"></div>
            </div>
          ) : (
            navItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;

            if (item.isDropdown) {
              const hasActiveSub = item.subItems?.some((sub: any) => sub.href !== "#" && pathname === sub.href);

              return (
                <div key={item.name} className="space-y-1">
                  <button
                    onClick={() => setIsProjectsOpen((prev) => !prev)}
                    className={`w-full flex items-center justify-between px-3 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer group ${
                      hasActiveSub
                        ? "bg-[#1D4ED8]/20 text-white"
                        : "text-[#999999] hover:bg-zinc-800 hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className={`w-4 h-4 transition-colors ${hasActiveSub ? "text-white" : "text-[#999999] group-hover:text-[#FFFFFF]"}`} />
                      <span>{item.name}</span>
                    </div>
                    <ChevronUp className={`w-4 h-4 text-zinc-400 transition-transform ${isProjectsOpen ? "" : "rotate-180"}`} />
                  </button>

                  <div className={`pl-6 space-y-1 overflow-hidden transition-all duration-300 ease-out ${isProjectsOpen ? "max-h-96 opacity-100 pt-1 overflow-y-auto" : "max-h-0 opacity-0 pt-0"}`}>
                    {item.subItems.map((sub: any, index: number) => {
                      const SubIcon = sub.icon;
                      const isSubActive = sub.href !== "#" && pathname === sub.href;
                      const isClickable = sub.href !== "#";
                      const subKey = `${sub.name}-${sub.id || index}`;

                      const itemContent = (
                        <div
                          className={`flex items-center gap-2.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                            isSubActive
                              ? "bg-[#1D4ED8] text-white shadow-sm"
                              : "text-zinc-400 group-hover:bg-zinc-800 group-hover:text-white"
                          }`}
                        >
                          {sub.iconUrl && isValidImageUrl(sub.iconUrl) ? (
                            isVideoUrl(sub.iconUrl) ? (
                              <video
                                src={sub.iconUrl}
                                autoPlay
                                loop
                                muted
                                playsInline
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setViewerUser({ name: sub.name, photoURL: sub.iconUrl });
                                  setIsViewerOpen(true);
                                }}
                                className="w-5 h-5 rounded object-cover shrink-0 cursor-pointer hover:scale-110 transition-transform pointer-events-auto"
                                title="Click to view full icon"
                              />
                            ) : (
                              <img
                                src={formatImageUrl(sub.iconUrl, 100)}
                                alt=""
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setViewerUser({ name: sub.name, photoURL: sub.iconUrl });
                                  setIsViewerOpen(true);
                                }}
                                referrerPolicy="no-referrer"
                                className="w-5 h-5 object-contain shrink-0 cursor-pointer hover:scale-110 transition-transform"
                                title="Click to view full icon"
                              />
                            )
                          ) : (
                            SubIcon && <SubIcon className={`w-4 h-4 shrink-0 transition-colors ${isSubActive ? "text-white" : "text-zinc-400 group-hover:text-white"}`} />
                          )}
                          <span className="truncate">{sub.name}</span>
                        </div>
                      );

                      if (isClickable) {
                        return (
                          <Link key={subKey} href={sub.href as any} onClick={onCloseMobile} className="block mb-1 group">
                            {itemContent}
                          </Link>
                        );
                      }

                      return <div key={subKey} className="mb-1 group">{itemContent}</div>;
                    })}
                  </div>
                </div>
              );
            }

            return (
              <Link
                key={item.name}
                href={item.href as any}
                onClick={onCloseMobile}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer group ${
                  isActive
                    ? "bg-[#1D4ED8] text-white shadow-sm"
                    : "text-[#999999] hover:bg-zinc-800 hover:text-white"
                }`}
              >
                <Icon
                  className={`w-4 h-4 transition-colors ${
                    isActive
                      ? "text-[#E0E0E0] group-hover:text-[#FFFFFF]"
                      : "text-[#999999] group-hover:text-[#FFFFFF]"
                  }`}
                />
                <span>{item.name}</span>
              </Link>
            );
          })
          )}
        </nav>
      </div>

      {/* Bottom Section: Profile Button & Trigger Popup */}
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
            isProfileActive || isMenuOpen
              ? "bg-[#1D4ED8] text-white shadow-sm"
              : "hover:bg-zinc-800 text-white"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              onClick={(e) => {
                e.stopPropagation();
                setViewerUser({
                  name: currentUser?.name,
                  username: currentUser?.username,
                  photoURL: resolvedPhotoURL || currentUser?.photoURL,
                });
                setIsViewerOpen(true);
              }}
              className="cursor-pointer hover:opacity-80 transition-opacity shrink-0"
              title="Click to view full icon"
            >
              {isResolvingPin ? (
                <div className="w-9 h-9 rounded-full bg-zinc-800 border border-zinc-700 animate-pulse" />
              ) : !avatarError && isValidImageUrl(resolvedPhotoURL || currentUser?.photoURL) ? (
                isVideoUrl(resolvedPhotoURL || currentUser?.photoURL) ? (
                  <video
                    src={resolvedPhotoURL || currentUser?.photoURL}
                    autoPlay
                    loop
                    muted
                    playsInline
                    title="Click to view video"
                    onError={() => setAvatarError(true)}
                    className="w-9 h-9 rounded-full object-cover border border-zinc-700 pointer-events-none"
                  />
                ) : (
                  <img
                    src={useRawFallback ? (resolvedPhotoURL || currentUser.photoURL) : formatGooglePhotoUrl(resolvedPhotoURL || currentUser.photoURL)}
                    alt={currentUser?.name || "User"}
                    referrerPolicy="no-referrer"
                    onError={() => {
                      const activeP = resolvedPhotoURL || currentUser?.photoURL;
                      if (!useRawFallback && formatGooglePhotoUrl(activeP) !== activeP) {
                        setUseRawFallback(true);
                      } else {
                        setAvatarError(true);
                      }
                    }}
                    className="w-9 h-9 rounded-full object-cover border border-zinc-700"
                  />
                )
              ) : (
                <div className="w-9 h-9 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-white text-sm font-bold select-none">
                  {(currentUser?.name?.[0] || currentUser?.username?.[0] || "U").toUpperCase()}
                </div>
              )}
            </div>
            <div className="text-left flex-1 min-w-0">
              <p className="text-sm font-semibold truncate leading-tight">
                {currentUser?.name}
              </p>
              <p className="text-xs text-zinc-400 font-mono truncate">
                @{currentUser?.username}
              </p>
            </div>
          </div>
          <ChevronUp
            className={`w-4 h-4 text-zinc-400 transition-transform ${
              isMenuOpen ? "" : "rotate-180"
            }`}
          />
        </button>
        )}

        {/* Profile Action Popup Menu */}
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

      {/* Sign Out Confirmation Modal (Root Level Overlay) */}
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
                    name: currentUser?.name,
                    username: currentUser?.username,
                    photoURL: resolvedPhotoURL || currentUser?.photoURL,
                  });
                  setIsViewerOpen(true);
                }}
                className="cursor-pointer hover:opacity-80 transition-opacity"
                title="Click to view full icon"
              >
                {!modalAvatarError && isValidImageUrl(resolvedPhotoURL || currentUser?.photoURL) ? (
                  isVideoUrl(resolvedPhotoURL || currentUser?.photoURL) ? (
                    <video
                      src={resolvedPhotoURL || currentUser?.photoURL}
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
                      src={modalUseRawFallback ? (resolvedPhotoURL || currentUser.photoURL) : formatGooglePhotoUrl(resolvedPhotoURL || currentUser.photoURL)}
                      alt={currentUser?.name || "User"}
                      referrerPolicy="no-referrer"
                      onError={() => {
                        const activeP = resolvedPhotoURL || currentUser?.photoURL;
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
                    {(currentUser?.name?.[0] || currentUser?.username?.[0] || "U").toUpperCase()}
                  </div>
                )}
              </div>
              <div className="space-y-0.5 text-center">
                <h4 className="text-base font-semibold text-white">{currentUser?.name}</h4>
                <p className="text-xs font-mono text-zinc-400">@{currentUser?.username || "user"}</p>
                <p className="text-xs text-zinc-400 truncate max-w-[260px]">{currentUser?.email}</p>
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
    </>
  );
}

export default function Sidebar({ mobileOpen = false, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isProjectRoute = pathname ? (() => {
    if (!pathname.includes("/projects/")) return false;
    if (pathname.includes("/create_project") || pathname.includes("/create-project")) return false;

    const parts = pathname.split("/");
    const projIndex = parts.indexOf("projects");
    if (projIndex !== -1 && parts.length > projIndex + 1) {
      const nextSegment = parts[projIndex + 1];
      return nextSegment && nextSegment !== "create_project" && nextSegment !== "create-project" && nextSegment !== "[project_id]";
    }
    return false;
  })() : false;

  if (!mounted) {
    return (
      <>
        <div
          className={`fixed inset-0 z-40 bg-black/80 backdrop-blur-sm md:hidden transition-opacity duration-300 ease-in-out ${
            mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
          }`}
          onClick={onCloseMobile}
        />
        <aside
          className={`fixed md:sticky top-0 left-0 z-50 md:z-30 h-screen shrink-0 transform transition-transform duration-300 ease-out md:translate-x-0 ${
            mobileOpen ? "translate-x-0 pointer-events-auto" : "-translate-x-full pointer-events-none md:pointer-events-auto"
          }`}
        >
          <div className="w-64 bg-[#000000] border-r border-zinc-800 flex flex-col h-screen p-4 justify-between rounded-r-2xl shadow-xl overflow-hidden md:sticky md:top-0">
            <div className="space-y-6">
              <div className="flex items-center gap-3 px-3 py-2 animate-pulse">
                <div className="w-8 h-8 bg-zinc-800 rounded-md"></div>
                <div className="w-28 h-5 bg-zinc-800/60 rounded"></div>
              </div>
            </div>
          </div>
        </aside>
      </>
    );
  }

  if (isProjectRoute) {
    return <ProjectSidebar mobileOpen={mobileOpen} onCloseMobile={onCloseMobile} />;
  }

  return <MainSidebar mobileOpen={mobileOpen} onCloseMobile={onCloseMobile} />;
}

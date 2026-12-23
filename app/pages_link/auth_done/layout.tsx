"use client";

import React, { useState, useEffect, Suspense } from "react";
import Sidebar from "@/components/dashboard/Sidebar";
import { Menu, X } from "lucide-react";
import { LoadingProvider, useLoading } from "@/components/dashboard/LoadingContext";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { collection, getDocs, onSnapshot, query, where } from "firebase/firestore";
import { playNotificationSound } from "@/public/audios/notificationChimeSound";
import { getOrInitUserFirebaseApp } from "@/lib/userDatabaseSdk";
import { subscribeToUserData, UserDataRow } from "@/lib/controllers/users";

export interface AppNotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  route: string;
}

function MobileTopBar({ setMobileOpen }: { setMobileOpen: (open: boolean) => void }) {
  const { isLoading } = useLoading();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || isLoading) {
    return (
      <div className="md:hidden flex items-center justify-between px-6 py-4 bg-black border-b border-zinc-800 sticky top-0 z-30 rounded-b-2xl shadow-lg">
        <div className="flex items-center gap-3 animate-pulse">
          <div className="w-6 h-6 rounded bg-zinc-800"></div>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded bg-zinc-800"></div>
            <div className="w-28 h-5 bg-zinc-800 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="md:hidden flex items-center justify-between px-6 py-4 bg-black border-b border-zinc-800 sticky top-0 z-30 rounded-b-2xl shadow-lg">
      <div className="flex items-center gap-3">
        <button
          onClick={() => setMobileOpen(true)}
          className="p-1 -ml-1 text-[#E0E0E0] hover:text-[#FFFFFF] transition-colors cursor-pointer"
          aria-label="Toggle Menu"
        >
          <Menu className="w-6 h-6" />
        </button>
        <div className="flex items-center gap-2.5">
          <img
            src="/favicon.webp"
            alt="Bengal Admin Logo"
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            className="w-7 h-7 object-contain select-none"
          />
          <span className="text-base font-bold text-white tracking-tight">Bengal Admin</span>
        </div>
      </div>
    </div>
  );
}

function GlobalAppNotifier() {
  const router = useRouter();
  const [inAppToast, setInAppToast] = useState<AppNotificationItem | null>(null);

  useEffect(() => {
    let isMounted = true;
    let globalUnsubs: Array<() => void> = [];

    const unsubscribeAuth = auth.onAuthStateChanged(async (currentUser) => {
      if (!currentUser || !isMounted) return;

      try {
        let uName = currentUser.email?.split("@")[0] || "user";
        const q = query(collection(db, "users"), where("uid", "==", currentUser.uid));
        const querySnapshot = await getDocs(q);
        if (!querySnapshot.empty) {
          const userData = querySnapshot.docs[0].data();
          if (userData.username) uName = userData.username;
        }

        // Fetch all projects for this admin user app-wide
        const projectsRef = collection(db, "users", uName, "projects");
        const projectsSnap = await getDocs(projectsRef);

        projectsSnap.forEach((projDocSnap) => {
          const projId = projDocSnap.id;
          const projData = projDocSnap.data();

          let uDb: any = null;
          try {
            const userSdkRes = getOrInitUserFirebaseApp(projData);
            if (userSdkRes && userSdkRes.db) {
              uDb = userSdkRes.db;
            }
          } catch {}

          const handleNewUser = (newUser: UserDataRow, controllerName: string, controllerRouteId: string, projectName: string, projectIdStr: string) => {
            const usersNotif = projData?.notificationSettings?.users;
            const inAppEnabled = usersNotif ? usersNotif.addNewUserInAppNotif !== false : true;
            const pushEnabled = usersNotif ? usersNotif.addNewUserPushNotif === true : false;

            const displayName =
              newUser.name ||
              newUser.username ||
              newUser.fullName ||
              newUser.displayName ||
              newUser.email ||
              newUser.phone ||
              newUser.id ||
              "New User";

            const targetRoute = `/projects/${projectIdStr}/${controllerRouteId || "users"}`;
            const projTitle = projectName || projectIdStr;

            const newNotifItem: AppNotificationItem = {
              id: `${newUser.id}-${Date.now()}`,
              title: `New User in ${projTitle}`,
              message: `User "${displayName}" added to "${controllerName || "Users"}"`,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              route: targetRoute,
            };

            let playedSound = false;

            if (inAppEnabled) {
              playNotificationSound();
              playedSound = true;
              setInAppToast(newNotifItem);

              setTimeout(() => {
                setInAppToast(null);
              }, 6000);
            }

            if (!pushEnabled) return;
            if (typeof window === "undefined" || !("Notification" in window)) return;
            if (Notification.permission !== "granted") return;

            try {
              if (!playedSound) {
                playNotificationSound();
              }

              const notifTitle = `Bengal Admin • New User Registered (${projTitle})`;
              const notifBody = `User: ${displayName}\nController: ${controllerName || "Users"}`;

              const notif = new Notification(notifTitle, {
                body: notifBody,
                icon: "/favicon.webp",
                badge: "/favicon.webp",
                tag: `global-app-user-${newUser.id}-${Date.now()}`,
                requireInteraction: false,
              });

              notif.onclick = () => {
                window.focus();
                window.location.href = targetRoute;
                notif.close();
              };
            } catch (err) {
              console.error("Error triggering push notification:", err);
            }
          };

          const handleDeletedUser = (deletedUser: UserDataRow, controllerName: string, controllerRouteId: string, projectName: string, projectIdStr: string) => {
            const usersNotif = projData?.notificationSettings?.users;
            const inAppEnabled = usersNotif ? usersNotif.deleteUserInAppNotif !== false : true;
            const pushEnabled = usersNotif ? usersNotif.deleteUserPushNotif === true : false;

            const displayName =
              deletedUser.name ||
              deletedUser.username ||
              deletedUser.fullName ||
              deletedUser.displayName ||
              deletedUser.email ||
              deletedUser.phone ||
              deletedUser.id ||
              "User";

            const targetRoute = `/projects/${projectIdStr}/${controllerRouteId || "users"}`;
            const projTitle = projectName || projectIdStr;

            const delNotifItem: AppNotificationItem = {
              id: `${deletedUser.id}-${Date.now()}`,
              title: `User Deleted in ${projTitle}`,
              message: `User "${displayName}" removed from "${controllerName || "Users"}"`,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              route: targetRoute,
            };

            let playedSound = false;

            if (inAppEnabled) {
              playNotificationSound();
              playedSound = true;
              setInAppToast(delNotifItem);

              setTimeout(() => {
                setInAppToast(null);
              }, 6000);
            }

            if (!pushEnabled) return;
            if (typeof window === "undefined" || !("Notification" in window)) return;
            if (Notification.permission !== "granted") return;

            try {
              if (!playedSound) {
                playNotificationSound();
              }

              const notifTitle = `Bengal Admin • User Deleted (${projTitle})`;
              const notifBody = `User: ${displayName}\nController: ${controllerName || "Users"}`;

              const notif = new Notification(notifTitle, {
                body: notifBody,
                icon: "/favicon.webp",
                badge: "/favicon.webp",
                tag: `global-app-del-user-${deletedUser.id}-${Date.now()}`,
                requireInteraction: false,
              });

              notif.onclick = () => {
                window.focus();
                window.location.href = targetRoute;
                notif.close();
              };
            } catch (err) {
              console.error("Error triggering push notification for deletion:", err);
            }
          };

          const handleProfileUpdatedUser = (updatedUser: UserDataRow, docId: string, controllerName: string, controllerRouteId: string, projectName: string, projectIdStr: string) => {
            const usersNotif = projData?.notificationSettings?.users;
            const inAppEnabled = usersNotif ? (usersNotif.profileUserInAppNotif ?? usersNotif.roleUserInAppNotif ?? true) !== false : true;
            const pushEnabled = usersNotif ? (usersNotif.profileUserPushNotif ?? usersNotif.roleUserPushNotif ?? false) === true : false;

            const displayName =
              updatedUser.name ||
              updatedUser.username ||
              updatedUser.fullName ||
              updatedUser.displayName ||
              updatedUser.email ||
              updatedUser.phone ||
              docId ||
              "User";

            const targetRoute = `/projects/${projectIdStr}/${controllerRouteId || "users"}`;
            const projTitle = projectName || projectIdStr;

            const profileNotifItem: AppNotificationItem = {
              id: `${docId}-${Date.now()}`,
              title: `User Info Updated in ${projTitle}`,
              message: `User "${displayName}" info was updated in "${controllerName || "Users"}"`,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              route: targetRoute,
            };

            let playedSound = false;

            if (inAppEnabled) {
              playNotificationSound();
              playedSound = true;
              setInAppToast(profileNotifItem);
              setTimeout(() => {
                setInAppToast(null);
              }, 6000);
            }

            if (!pushEnabled) return;
            if (typeof window === "undefined" || !("Notification" in window)) return;
            if (Notification.permission !== "granted") return;

            try {
              if (!playedSound) {
                playNotificationSound();
              }

              const notifTitle = `Bengal Admin • User Info Updated (${projTitle})`;
              const notifBody = `User: ${displayName}\nController: ${controllerName || "Users"}`;

              const notif = new Notification(notifTitle, {
                body: notifBody,
                icon: "/favicon.webp",
                badge: "/favicon.webp",
                tag: `global-app-profile-user-${docId}-${Date.now()}`,
                requireInteraction: false,
              });

              notif.onclick = () => {
                window.focus();
                window.location.href = targetRoute;
                notif.close();
              };
            } catch (err) {
              console.error("Error triggering push notification for profile update:", err);
            }
          };

          const handleSuspendedUser = (docData: any, docId: string, controllerName: string, controllerRouteId: string, projectName: string, projectIdStr: string) => {
            const usersNotif = projData?.notificationSettings?.users;
            const inAppEnabled = usersNotif ? usersNotif.suspendUserInAppNotif !== false : true;
            const pushEnabled = usersNotif ? usersNotif.suspendUserPushNotif === true : false;

            const displayName =
              docData.name ||
              docData.username ||
              docData.fullName ||
              docData.displayName ||
              docData.email ||
              docData.phone ||
              docId ||
              "User";

            const targetRoute = `/projects/${projectIdStr}/${controllerRouteId || "users"}`;
            const projTitle = projectName || projectIdStr;

            const suspendNotifItem: AppNotificationItem = {
              id: `${docId}-${Date.now()}`,
              title: `User Suspended in ${projTitle}`,
              message: `User "${displayName}" was suspended in "${controllerName || "Users"}"`,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              route: targetRoute,
            };

            let playedSound = false;

            if (inAppEnabled) {
              playNotificationSound();
              playedSound = true;
              setInAppToast(suspendNotifItem);
              setTimeout(() => {
                setInAppToast(null);
              }, 6000);
            }

            if (!pushEnabled) return;
            if (typeof window === "undefined" || !("Notification" in window)) return;
            if (Notification.permission !== "granted") return;

            try {
              if (!playedSound) {
                playNotificationSound();
              }

              const notifTitle = `Bengal Admin • User Suspended (${projTitle})`;
              const notifBody = `User: ${displayName}\nController: ${controllerName || "Users"}`;

              const notif = new Notification(notifTitle, {
                body: notifBody,
                icon: "/favicon.webp",
                badge: "/favicon.webp",
                tag: `global-app-suspend-user-${docId}-${Date.now()}`,
                requireInteraction: false,
              });

              notif.onclick = () => {
                window.focus();
                window.location.href = targetRoute;
                notif.close();
              };
            } catch (err) {
              console.error("Error triggering push notification for suspension:", err);
            }
          };

          const handleBannedUser = (docData: any, docId: string, controllerName: string, controllerRouteId: string, projectName: string, projectIdStr: string) => {
            const usersNotif = projData?.notificationSettings?.users;
            const inAppEnabled = usersNotif ? usersNotif.banUserInAppNotif !== false : true;
            const pushEnabled = usersNotif ? usersNotif.banUserPushNotif === true : false;

            const displayName =
              docData.name ||
              docData.username ||
              docData.fullName ||
              docData.displayName ||
              docData.email ||
              docData.phone ||
              docId ||
              "User";

            const targetRoute = `/projects/${projectIdStr}/${controllerRouteId || "users"}`;
            const projTitle = projectName || projectIdStr;

            const banNotifItem: AppNotificationItem = {
              id: `${docId}-${Date.now()}`,
              title: `User Banned in ${projTitle}`,
              message: `User "${displayName}" was permanently banned in "${controllerName || "Users"}"`,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              route: targetRoute,
            };

            let playedSound = false;

            if (inAppEnabled) {
              playNotificationSound();
              playedSound = true;
              setInAppToast(banNotifItem);
              setTimeout(() => {
                setInAppToast(null);
              }, 6000);
            }

            if (!pushEnabled) return;
            if (typeof window === "undefined" || !("Notification" in window)) return;
            if (Notification.permission !== "granted") return;

            try {
              if (!playedSound) {
                playNotificationSound();
              }

              const notifTitle = `Bengal Admin • User Banned (${projTitle})`;
              const notifBody = `User: ${displayName}\nController: ${controllerName || "Users"}`;

              const notif = new Notification(notifTitle, {
                body: notifBody,
                icon: "/favicon.webp",
                badge: "/favicon.webp",
                tag: `global-app-ban-user-${docId}-${Date.now()}`,
                requireInteraction: false,
              });

              notif.onclick = () => {
                window.focus();
                window.location.href = targetRoute;
                notif.close();
              };
            } catch (err) {
              console.error("Error triggering push notification for ban:", err);
            }
          };

          // Listen to controllers of this project
          const controllerCollRef = collection(db, "users", uName, "projects", projId, "controller");
          const unsubCtrl = onSnapshot(controllerCollRef, (colSnap: any) => {
            colSnap.forEach((docSnap: any) => {
              const data = docSnap.data();
              const cName = data.name || docSnap.id || "Users";
              const cPath = data.path || "";
              const cRouteId = docSnap.id || cPath || "users";

              if (cPath) {
                // 1. Live userDb
                if (uDb) {
                  const unsubLive = subscribeToUserData(
                    cPath,
                    () => {},
                    () => {},
                    {
                      onUserAdded: (newUser) => {
                        handleNewUser(newUser, cName, cRouteId, projData.projectName, projId);
                      },
                      onUserDeleted: (deletedUser) => {
                        handleDeletedUser(deletedUser, cName, cRouteId, projData.projectName, projId);
                      },
                    },
                    uDb
                  );
                  globalUnsubs.push(unsubLive);
                }

                // 2. Central Admin DB docs
                const adminDocsRef = collection(db, "users", uName, "projects", projId, "db_collections", cPath, "docs");
                let isInitialAdmin = true;
                const unsubAdmin = onSnapshot(adminDocsRef, (snap: any) => {
                  if (isInitialAdmin) {
                    isInitialAdmin = false;
                  } else {
                    snap.docChanges().forEach((change: any) => {
                      if (change.type === "added") {
                        const newUser = { id: change.doc.id, ...change.doc.data() };
                        handleNewUser(newUser, cName, cRouteId, projData.projectName, projId);
                      } else if (change.type === "removed") {
                        const deletedUser = { id: change.doc.id, ...change.doc.data() };
                        handleDeletedUser(deletedUser, cName, cRouteId, projData.projectName, projId);
                      } else if (change.type === "modified") {
                        const updatedData = change.doc.data();
                        if (updatedData.status === "banned" || updatedData.banned === true || updatedData.isBanned === true) {
                          handleBannedUser(updatedData, change.doc.id, cName, cRouteId, projData.projectName, projId);
                        } else if (updatedData.status === "suspended" || updatedData.suspended === true || updatedData.isSuspended === true) {
                          handleSuspendedUser(updatedData, change.doc.id, cName, cRouteId, projData.projectName, projId);
                        } else {
                          handleProfileUpdatedUser(updatedData, change.doc.id, cName, cRouteId, projData.projectName, projId);
                        }
                      }
                    });
                  }
                }, () => {});
                globalUnsubs.push(unsubAdmin);
              }
            });
          });
          globalUnsubs.push(unsubCtrl);
        });
      } catch (err) {
        console.error("Error in GlobalAppNotifier multi-project setup:", err);
      }
    });

    return () => {
      isMounted = false;
      unsubscribeAuth();
      globalUnsubs.forEach((unsub) => unsub());
    };
  }, []);

  if (!inAppToast) return null;

  return (
    <div
      onClick={() => {
        if (inAppToast?.route) {
          router.push(inAppToast.route);
          setInAppToast(null);
        }
      }}
      className="fixed bottom-5 right-5 z-[9999] w-72 bg-zinc-900 border border-zinc-700 rounded-md shadow-2xl p-3 pr-8 animate-slideUp text-white cursor-pointer hover:border-zinc-500 transition-all select-none"
      style={{ height: 'auto', minHeight: 'unset', maxHeight: 'none' }}
    >
      <button
        onClick={(e) => {
          e.stopPropagation();
          setInAppToast(null);
        }}
        className="absolute top-2 right-2 text-zinc-400 hover:text-white transition-colors p-1 cursor-pointer"
        aria-label="Close"
      >
        <X className="w-3.5 h-3.5" />
      </button>

      <div>
        <div className="flex items-center justify-between pr-1">
          <h4 className="text-[11px] font-bold text-white tracking-wide truncate">{inAppToast.title}</h4>
          <span className="text-[9px] text-zinc-400 shrink-0 ml-2">{inAppToast.time}</span>
        </div>
        <p className="text-[11px] text-zinc-300 mt-0.5 leading-tight break-words">{inAppToast.message}</p>
      </div>
    </div>
  );
}

export default function AuthDoneLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <LoadingProvider>
      <div className="flex flex-col md:flex-row -mx-6 sm:-mx-10 lg:-mx-16 -my-12 min-h-[calc(100vh-4rem)] items-stretch relative">
        {/* Mobile Top Bar: Sidebar menu button on the left */}
        <Suspense fallback={null}>
          <MobileTopBar setMobileOpen={setMobileOpen} />
        </Suspense>

        {/* Sidebar with smooth slide & fade animation */}
        <Suspense fallback={null}>
          <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
        </Suspense>

        {/* Main Content Area */}
        <main className="flex-1 p-6 sm:p-10 lg:p-16 overflow-y-auto max-w-full min-w-0">
          {children}
        </main>
      </div>

      {/* Global Bottom-Right In-App Notification Toast Notifier */}
      <Suspense fallback={null}>
        <GlobalAppNotifier />
      </Suspense>
    </LoadingProvider>
  );
}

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

          const getChangedFieldLabels = (oldObj: any, newObj: any): string[] => {
            if (!oldObj || !newObj) return [];
            const changed: string[] = [];
            const ignoreKeys = new Set(["id", "updatedAt", "updated_at", "lastModified", "timestamp"]);

            const allKeys = Array.from(new Set([...Object.keys(oldObj), ...Object.keys(newObj)]));
            for (const key of allKeys) {
              if (ignoreKeys.has(key)) continue;
              if (String(oldObj[key] ?? "") !== String(newObj[key] ?? "")) {
                let label = key
                  .replace(/_/g, " ")
                  .replace(/([A-Z])/g, " $1")
                  .toLowerCase()
                  .replace(/\b\w/g, (c) => c.toUpperCase())
                  .trim();
                changed.push(label);
              }
            }
            return changed;
          };

          const notifyProductEvent = (
            eventType: "added" | "deleted" | "modified",
            prodData: any,
            docId: string,
            controllerName: string,
            controllerRouteId: string,
            projectName: string,
            projectIdStr: string,
            changedFields: string[] = []
          ) => {
            const dedupKey = `${projectIdStr}-${docId}-${eventType}`;
            if (typeof window !== "undefined") {
              if (!(window as any).__bengalRecentEvents) {
                (window as any).__bengalRecentEvents = new Set();
              }
              if ((window as any).__bengalRecentEvents.has(dedupKey)) {
                return;
              }
              (window as any).__bengalRecentEvents.add(dedupKey);
              setTimeout(() => {
                (window as any).__bengalRecentEvents?.delete(dedupKey);
              }, 3000);
            }

            const pNotif = projData?.notificationSettings?.products;
            const inAppEnabled = pNotif
              ? (pNotif.inAppNotif ?? pNotif.stockStatusInAppNotif ?? pNotif.deleteProductInAppNotif ?? pNotif.priceChangeInAppNotif ?? true) !== false
              : true;
            const pushEnabled = pNotif
              ? (pNotif.pushNotif ?? pNotif.stockStatusPushNotif ?? pNotif.deleteProductPushNotif ?? pNotif.priceChangePushNotif ?? false) === true
              : false;

            const prodName =
              prodData.name ||
              prodData.title ||
              prodData.productName ||
              prodData.label ||
              docId ||
              "Product";

            const targetRoute = `/projects/${projectIdStr}/${controllerRouteId || "products"}`;
            const projTitle = projectName || projectIdStr;

            let actionTitle = "Product Updated";
            let actionDetail = "";

            if (eventType === "added") {
              actionTitle = "New Product Added";
              actionDetail = `Product "${prodName}" was added`;
            } else if (eventType === "deleted") {
              actionTitle = "Product Deleted";
              actionDetail = `Product "${prodName}" was deleted`;
            } else {
              actionTitle = "Product Updated";
              const fieldsStr = changedFields.length > 0 ? ` (Updated: ${changedFields.join(", ")})` : "";
              actionDetail = `Product "${prodName}" updated${fieldsStr}`;
            }

            const notifItem: AppNotificationItem = {
              id: `${docId}-${Date.now()}`,
              title: `${actionTitle} in ${projTitle}`,
              message: `${actionDetail} in "${controllerName || "Products"}"`,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              route: targetRoute,
            };

            let playedSound = false;

            if (inAppEnabled) {
              playNotificationSound();
              playedSound = true;
              setInAppToast(notifItem);
              setTimeout(() => {
                setInAppToast(null);
              }, 6000);
            }

            if (!pushEnabled) return;
            if (typeof window === "undefined" || !("Notification" in window)) return;
            if (Notification.permission !== "granted") return;

            try {
              if (!playedSound) playNotificationSound();

              const notifTitle = `Bengal Admin • ${actionTitle} (${projTitle})`;
              const notifBody = `Product: ${prodName}\n${actionDetail}\nController: ${controllerName || "Products"}`;

              const notif = new Notification(notifTitle, {
                body: notifBody,
                icon: "/favicon.webp",
                badge: "/favicon.webp",
                tag: `global-app-prod-${eventType}-${docId}-${Date.now()}`,
                requireInteraction: false,
              });

              notif.onclick = () => {
                window.focus();
                window.location.href = targetRoute;
                notif.close();
              };
            } catch (err) {
              console.error("Error triggering push notification for product event:", err);
            }
          };

          const notifyUserEvent = (
            eventType: "added" | "deleted" | "modified",
            userData: any,
            docId: string,
            controllerName: string,
            controllerRouteId: string,
            projectName: string,
            projectIdStr: string,
            changedFields: string[] = []
          ) => {
            const dedupKey = `${projectIdStr}-${docId}-${eventType}`;
            if (typeof window !== "undefined") {
              if (!(window as any).__bengalRecentEvents) {
                (window as any).__bengalRecentEvents = new Set();
              }
              if ((window as any).__bengalRecentEvents.has(dedupKey)) {
                return;
              }
              (window as any).__bengalRecentEvents.add(dedupKey);
              setTimeout(() => {
                (window as any).__bengalRecentEvents?.delete(dedupKey);
              }, 3000);
            }

            const uNotif = projData?.notificationSettings?.users;
            const inAppEnabled = uNotif
              ? (uNotif.inAppNotif ?? uNotif.addNewUserInAppNotif ?? uNotif.deleteUserInAppNotif ?? uNotif.profileUserInAppNotif ?? true) !== false
              : true;
            const pushEnabled = uNotif
              ? (uNotif.pushNotif ?? uNotif.addNewUserPushNotif ?? uNotif.deleteUserPushNotif ?? uNotif.profileUserPushNotif ?? false) === true
              : false;

            const displayName =
              userData.name ||
              userData.username ||
              userData.fullName ||
              userData.displayName ||
              userData.email ||
              userData.phone ||
              docId ||
              "User";

            const targetRoute = `/projects/${projectIdStr}/${controllerRouteId || "users"}`;
            const projTitle = projectName || projectIdStr;

            let actionTitle = "User Updated";
            let actionDetail = "";

            if (eventType === "added") {
              actionTitle = "New User Added";
              actionDetail = `User "${displayName}" was added`;
            } else if (eventType === "deleted") {
              actionTitle = "User Deleted";
              actionDetail = `User "${displayName}" was deleted`;
            } else {
              actionTitle = "User Updated";
              const fieldsStr = changedFields.length > 0 ? ` (Updated: ${changedFields.join(", ")})` : "";
              actionDetail = `User "${displayName}" updated${fieldsStr}`;
            }

            const notifItem: AppNotificationItem = {
              id: `${docId}-${Date.now()}`,
              title: `${actionTitle} in ${projTitle}`,
              message: `${actionDetail} in "${controllerName || "Users"}"`,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              route: targetRoute,
            };

            let playedSound = false;

            if (inAppEnabled) {
              playNotificationSound();
              playedSound = true;
              setInAppToast(notifItem);
              setTimeout(() => {
                setInAppToast(null);
              }, 6000);
            }

            if (!pushEnabled) return;
            if (typeof window === "undefined" || !("Notification" in window)) return;
            if (Notification.permission !== "granted") return;

            try {
              if (!playedSound) playNotificationSound();

              const notifTitle = `Bengal Admin • ${actionTitle} (${projTitle})`;
              const notifBody = `User: ${displayName}\n${actionDetail}\nController: ${controllerName || "Users"}`;

              const notif = new Notification(notifTitle, {
                body: notifBody,
                icon: "/favicon.webp",
                badge: "/favicon.webp",
                tag: `global-app-user-${eventType}-${docId}-${Date.now()}`,
                requireInteraction: false,
              });

              notif.onclick = () => {
                window.focus();
                window.location.href = targetRoute;
                notif.close();
              };
            } catch (err) {
              console.error("Error triggering push notification for user event:", err);
            }
          };

          const notifyBannerEvent = (
            eventType: "added" | "deleted" | "modified",
            bannerData: any,
            docId: string,
            controllerName: string,
            controllerRouteId: string,
            projectName: string,
            projectIdStr: string,
            changedFields: string[] = []
          ) => {
            const dedupKey = `${projectIdStr}-${docId}-${eventType}`;
            if (typeof window !== "undefined") {
              if (!(window as any).__bengalRecentEvents) {
                (window as any).__bengalRecentEvents = new Set();
              }
              if ((window as any).__bengalRecentEvents.has(dedupKey)) {
                return;
              }
              (window as any).__bengalRecentEvents.add(dedupKey);
              setTimeout(() => {
                (window as any).__bengalRecentEvents?.delete(dedupKey);
              }, 3000);
            }

            const bNotif = projData?.notificationSettings?.banners;
            const inAppEnabled = bNotif ? (bNotif.inAppNotif ?? true) !== false : true;
            const pushEnabled = bNotif ? (bNotif.pushNotif ?? false) === true : false;

            const bannerName =
              bannerData.name ||
              bannerData.title ||
              bannerData.bannerName ||
              bannerData.label ||
              docId ||
              "Banner";

            const targetRoute = `/projects/${projectIdStr}/${controllerRouteId || "banners"}`;
            const projTitle = projectName || projectIdStr;

            let actionTitle = "Banner Updated";
            let actionDetail = "";

            if (eventType === "added") {
              actionTitle = "New Banner Added";
              actionDetail = `Banner "${bannerName}" was added`;
            } else if (eventType === "deleted") {
              actionTitle = "Banner Deleted";
              actionDetail = `Banner "${bannerName}" was deleted`;
            } else {
              actionTitle = "Banner Updated";
              const fieldsStr = changedFields.length > 0 ? ` (Updated: ${changedFields.join(", ")})` : "";
              actionDetail = `Banner "${bannerName}" updated${fieldsStr}`;
            }

            const notifItem: AppNotificationItem = {
              id: `${docId}-${Date.now()}`,
              title: `${actionTitle} in ${projTitle}`,
              message: `${actionDetail} in "${controllerName || "Banners"}"`,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              route: targetRoute,
            };

            let playedSound = false;

            if (inAppEnabled) {
              playNotificationSound();
              playedSound = true;
              setInAppToast(notifItem);
              setTimeout(() => {
                setInAppToast(null);
              }, 6000);
            }

            if (!pushEnabled) return;
            if (typeof window === "undefined" || !("Notification" in window)) return;
            if (Notification.permission !== "granted") return;

            try {
              if (!playedSound) playNotificationSound();

              const notifTitle = `Bengal Admin • ${actionTitle} (${projTitle})`;
              const notifBody = `Banner: ${bannerName}\n${actionDetail}\nController: ${controllerName || "Banners"}`;

              const notif = new Notification(notifTitle, {
                body: notifBody,
                icon: "/favicon.webp",
                badge: "/favicon.webp",
                tag: `global-app-banner-${eventType}-${docId}-${Date.now()}`,
                requireInteraction: false,
              });

              notif.onclick = () => {
                window.focus();
                window.location.href = targetRoute;
                notif.close();
              };
            } catch (err) {
              console.error("Error triggering push notification for banner event:", err);
            }
          };

          const notifyOrderEvent = (
            eventType: "added" | "deleted" | "modified",
            orderData: any,
            docId: string,
            controllerName: string,
            controllerRouteId: string,
            projectName: string,
            projectIdStr: string,
            changedFields: string[] = []
          ) => {
            const dedupKey = `${projectIdStr}-${docId}-${eventType}`;
            if (typeof window !== "undefined") {
              if (!(window as any).__bengalRecentEvents) {
                (window as any).__bengalRecentEvents = new Set();
              }
              if ((window as any).__bengalRecentEvents.has(dedupKey)) {
                return;
              }
              (window as any).__bengalRecentEvents.add(dedupKey);
              setTimeout(() => {
                (window as any).__bengalRecentEvents?.delete(dedupKey);
              }, 3000);
            }

            const oNotif = projData?.notificationSettings?.orders;
            const inAppEnabled = oNotif ? (oNotif.inAppNotif ?? true) !== false : true;
            const pushEnabled = oNotif ? (oNotif.pushNotif ?? false) === true : false;

            const orderName =
              orderData.name ||
              orderData.title ||
              orderData.orderName ||
              orderData.customerName ||
              orderData.customer ||
              orderData.label ||
              docId ||
              "Order";

            const targetRoute = `/projects/${projectIdStr}/${controllerRouteId || "orders"}`;
            const projTitle = projectName || projectIdStr;

            let actionTitle = "Order Updated";
            let actionDetail = "";

            if (eventType === "added") {
              actionTitle = "New Order Received";
              actionDetail = `New order "${orderName}" was received`;
            } else if (eventType === "deleted") {
              actionTitle = "Order Deleted";
              actionDetail = `Order "${orderName}" was deleted`;
            } else {
              actionTitle = "Order Updated";
              const fieldsStr = changedFields.length > 0 ? ` (Updated: ${changedFields.join(", ")})` : "";
              actionDetail = `Order "${orderName}" updated${fieldsStr}`;
            }

            const notifItem: AppNotificationItem = {
              id: `${docId}-${Date.now()}`,
              title: `${actionTitle} in ${projTitle}`,
              message: `${actionDetail} in "${controllerName || "Orders"}"`,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              route: targetRoute,
            };

            let playedSound = false;

            if (inAppEnabled) {
              playNotificationSound();
              playedSound = true;
              setInAppToast(notifItem);
              setTimeout(() => {
                setInAppToast(null);
              }, 6000);
            }

            if (!pushEnabled) return;
            if (typeof window === "undefined" || !("Notification" in window)) return;
            if (Notification.permission !== "granted") return;

            try {
              if (!playedSound) playNotificationSound();

              const notifTitle = `Bengal Admin • ${actionTitle} (${projTitle})`;
              const notifBody = `Order: ${orderName}\n${actionDetail}\nController: ${controllerName || "Orders"}`;

              const notif = new Notification(notifTitle, {
                body: notifBody,
                icon: "/favicon.webp",
                badge: "/favicon.webp",
                tag: `global-app-order-${eventType}-${docId}-${Date.now()}`,
                requireInteraction: false,
              });

              notif.onclick = () => {
                window.focus();
                window.location.href = targetRoute;
                notif.close();
              };
            } catch (err) {
              console.error("Error triggering push notification for order event:", err);
            }
          };

          const notifyControllerEvent = (
            eventType: "added" | "deleted",
            controllerData: any,
            controllerId: string,
            projectName: string,
            projectIdStr: string
          ) => {
            const dedupKey = `${projectIdStr}-ctrl-${controllerId}-${eventType}`;
            if (typeof window !== "undefined") {
              if (!(window as any).__bengalRecentEvents) {
                (window as any).__bengalRecentEvents = new Set();
              }
              if ((window as any).__bengalRecentEvents.has(dedupKey)) {
                return;
              }
              (window as any).__bengalRecentEvents.add(dedupKey);
              setTimeout(() => {
                (window as any).__bengalRecentEvents?.delete(dedupKey);
              }, 3000);
            }

            const cNotif = projData?.notificationSettings?.controllers;
            const inAppEnabled = cNotif ? (cNotif.inAppNotif ?? true) !== false : true;
            const pushEnabled = cNotif ? (cNotif.pushNotif ?? false) === true : false;

            const cName = controllerData.name || controllerId || "Controller";
            const targetRoute = `/projects/${projectIdStr}/add-controller/list`;
            const projTitle = projectName || projectIdStr;

            let actionTitle = eventType === "added" ? "New Controller Added" : "Controller Deleted";
            let actionDetail = eventType === "added"
              ? `Controller "${cName}" was added to project`
              : `Controller "${cName}" was removed from project`;

            const notifItem: AppNotificationItem = {
              id: `ctrl-${controllerId}-${Date.now()}`,
              title: `${actionTitle} in ${projTitle}`,
              message: actionDetail,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              route: targetRoute,
            };

            let playedSound = false;

            if (inAppEnabled) {
              playNotificationSound();
              playedSound = true;
              setInAppToast(notifItem);
              setTimeout(() => {
                setInAppToast(null);
              }, 6000);
            }

            if (!pushEnabled) return;
            if (typeof window === "undefined" || !("Notification" in window)) return;
            if (Notification.permission !== "granted") return;

            try {
              if (!playedSound) playNotificationSound();

              const notifTitle = `Bengal Admin • ${actionTitle} (${projTitle})`;
              const notifBody = `${actionDetail}\nProject: ${projTitle}`;

              const notif = new Notification(notifTitle, {
                body: notifBody,
                icon: "/favicon.webp",
                badge: "/favicon.webp",
                tag: `global-app-ctrl-${eventType}-${controllerId}-${Date.now()}`,
                requireInteraction: false,
              });

              notif.onclick = () => {
                window.focus();
                window.location.href = targetRoute;
                notif.close();
              };
            } catch (err) {
              console.error("Error triggering push notification for controller event:", err);
            }
          };

          // Listen to controllers of this project
          const controllerCollRef = collection(db, "users", uName, "projects", projId, "controller");
          let isInitialCtrl = true;
          const prevControllersMap = new Map<string, any>();

          const unsubCtrl = onSnapshot(controllerCollRef, (colSnap: any) => {
            if (isInitialCtrl) {
              isInitialCtrl = false;
              colSnap.forEach((docSnap: any) => {
                prevControllersMap.set(docSnap.id, docSnap.data());
              });
            } else {
              colSnap.docChanges().forEach((change: any) => {
                const ctrlId = change.doc.id;
                const ctrlData = change.doc.data();
                if (change.type === "added") {
                  prevControllersMap.set(ctrlId, ctrlData);
                  notifyControllerEvent("added", ctrlData, ctrlId, projData.projectName, projId);
                } else if (change.type === "removed") {
                  prevControllersMap.delete(ctrlId);
                  notifyControllerEvent("deleted", ctrlData, ctrlId, projData.projectName, projId);
                }
              });
            }

            colSnap.forEach((docSnap: any) => {
              const data = docSnap.data();
              const cName = data.name || docSnap.id || "Users";
              const cPath = data.path || "";
              const cRouteId = docSnap.id || cPath || "users";
              const lowerName = cName.toLowerCase();
              const lowerPath = cPath.toLowerCase();
              const lowerRoute = cRouteId.toLowerCase();

              const isBannerController =
                lowerRoute.includes("banner") ||
                lowerPath.includes("banner") ||
                lowerName.includes("banner") ||
                lowerRoute.includes("slider") ||
                lowerPath.includes("slider") ||
                lowerName.includes("slider") ||
                lowerRoute.includes("gallery") ||
                lowerPath.includes("gallery") ||
                lowerName.includes("gallery") ||
                lowerRoute.includes("slide") ||
                lowerPath.includes("slide") ||
                lowerName.includes("slide");

              const isOrderController =
                !isBannerController &&
                (lowerRoute.includes("order") ||
                 lowerPath.includes("order") ||
                 lowerName.includes("order"));

              const isProductController =
                !isBannerController &&
                !isOrderController &&
                (lowerRoute.includes("product") ||
                 lowerPath.includes("product") ||
                 lowerName.includes("product"));

              if (cPath) {
                // 1. Live userDb
                if (uDb) {
                  const unsubLive = subscribeToUserData(
                    cPath,
                    () => {},
                    () => {},
                    {
                      onUserAdded: (item) => {
                        if (isBannerController) {
                          notifyBannerEvent("added", item, item.id, cName, cRouteId, projData.projectName, projId);
                        } else if (isOrderController) {
                          notifyOrderEvent("added", item, item.id, cName, cRouteId, projData.projectName, projId);
                        } else if (isProductController) {
                          notifyProductEvent("added", item, item.id, cName, cRouteId, projData.projectName, projId);
                        } else {
                          notifyUserEvent("added", item, item.id, cName, cRouteId, projData.projectName, projId);
                        }
                      },
                      onUserDeleted: (item) => {
                        if (isBannerController) {
                          notifyBannerEvent("deleted", item, item.id, cName, cRouteId, projData.projectName, projId);
                        } else if (isOrderController) {
                          notifyOrderEvent("deleted", item, item.id, cName, cRouteId, projData.projectName, projId);
                        } else if (isProductController) {
                          notifyProductEvent("deleted", item, item.id, cName, cRouteId, projData.projectName, projId);
                        } else {
                          notifyUserEvent("deleted", item, item.id, cName, cRouteId, projData.projectName, projId);
                        }
                      },
                    },
                    uDb
                  );
                  globalUnsubs.push(unsubLive);
                }

                // 2. Central Admin DB docs
                const adminDocsRef = collection(db, "users", uName, "projects", projId, "db_collections", cPath, "docs");
                let isInitialAdmin = true;
                const prevDocsMap = new Map<string, any>();

                const unsubAdmin = onSnapshot(adminDocsRef, (snap: any) => {
                  if (isInitialAdmin) {
                    isInitialAdmin = false;
                    snap.forEach((docSnap: any) => {
                      prevDocsMap.set(docSnap.id, docSnap.data());
                    });
                  } else {
                    snap.docChanges().forEach((change: any) => {
                      const docId = change.doc.id;
                      const updatedData = change.doc.data();
                      const oldData = prevDocsMap.get(docId);

                      if (change.type === "removed") {
                        prevDocsMap.delete(docId);
                        const removedObj = { id: docId, ...updatedData };
                        if (isBannerController) {
                          notifyBannerEvent("deleted", removedObj, docId, cName, cRouteId, projData.projectName, projId);
                        } else if (isOrderController) {
                          notifyOrderEvent("deleted", removedObj, docId, cName, cRouteId, projData.projectName, projId);
                        } else if (isProductController) {
                          notifyProductEvent("deleted", removedObj, docId, cName, cRouteId, projData.projectName, projId);
                        } else {
                          notifyUserEvent("deleted", removedObj, docId, cName, cRouteId, projData.projectName, projId);
                        }
                      } else if (change.type === "added") {
                        prevDocsMap.set(docId, updatedData);
                        const addedObj = { id: docId, ...updatedData };
                        if (isBannerController) {
                          notifyBannerEvent("added", addedObj, docId, cName, cRouteId, projData.projectName, projId);
                        } else if (isOrderController) {
                          notifyOrderEvent("added", addedObj, docId, cName, cRouteId, projData.projectName, projId);
                        } else if (isProductController) {
                          notifyProductEvent("added", addedObj, docId, cName, cRouteId, projData.projectName, projId);
                        } else {
                          notifyUserEvent("added", addedObj, docId, cName, cRouteId, projData.projectName, projId);
                        }
                      } else if (change.type === "modified") {
                        prevDocsMap.set(docId, updatedData);
                        const changedLabels = getChangedFieldLabels(oldData, updatedData);
                        if (isBannerController) {
                          notifyBannerEvent("modified", updatedData, docId, cName, cRouteId, projData.projectName, projId, changedLabels);
                        } else if (isOrderController) {
                          notifyOrderEvent("modified", updatedData, docId, cName, cRouteId, projData.projectName, projId, changedLabels);
                        } else if (isProductController) {
                          notifyProductEvent("modified", updatedData, docId, cName, cRouteId, projData.projectName, projId, changedLabels);
                        } else {
                          notifyUserEvent("modified", updatedData, docId, cName, cRouteId, projData.projectName, projId, changedLabels);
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

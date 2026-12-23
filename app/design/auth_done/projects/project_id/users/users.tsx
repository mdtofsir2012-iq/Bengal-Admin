"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { Users, AlertCircle, MoreHorizontal, Eye, User, Trash2, Edit3, ShieldAlert, ShieldCheck, UserX, UserCheck } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, collection, query, where, getDocs, onSnapshot } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";
import { subscribeToUserData, UserDataRow, formatFirestoreError, detectImageUrl, formatImageUrl, isVideoUrl } from "@/lib/controllers/users";
import { getOrInitUserFirebaseApp } from "@/lib/userDatabaseSdk";
import UserProfileModal from "./UserProfileModal";
import DeleteUserModal from "./DeleteUserModal";
import EditUserModal from "./EditUserModal";
import BanUnbanModal from "./BanUnbanModal";
import ProjectNotFound from "@/components/dashboard/projects/ProjectNotFound";
import SuspendUnsuspendModal from "./SuspendUnsuspendModal";
import ImageProfileIconView from "@/components/dashboard/media_kits/ImageView";
import { playNotificationSound } from "@/public/audios/notificationChimeSound";

export default function UsersScreen({ controllerId, controllerName, collectionPath }: { controllerId?: string; controllerName?: string; collectionPath?: string }) {
  const router = useRouter();
  const { setIsLoading } = useLoading();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "demo_project";

  const [loading, setLoading] = useState(true);
  const [projectNotFound, setProjectNotFound] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [projectData, setProjectData] = useState<{ projectName?: string; projectId?: string; apiKey?: string; authDomain?: string; storageBucket?: string; messagingSenderId?: string; appId?: string; addNewUserPushNotif?: boolean; notificationPreferences?: any }>({});
  const [userDb, setUserDb] = useState<any>(null);
  const [currentUsername, setCurrentUsername] = useState<string>("user");
  const [userPath, setUserPath] = useState("users");
  const [actualProjectId, setActualProjectId] = useState<string>("");
  const [baseControllerId, setBaseControllerId] = useState<string>("users");
  const [dynamicTitle, setDynamicTitle] = useState(controllerName || "Users");
  const [usersList, setUsersList] = useState<UserDataRow[]>([]);
  const [fetchError, setFetchError] = useState("");

  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewerPhotoUrl, setViewerPhotoUrl] = useState<string | null>(null);
  const [viewerUserObj, setViewerUserObj] = useState<UserDataRow | null>(null);

  const handleViewPhoto = (url: string, userObj?: UserDataRow | null) => {
    setViewerPhotoUrl(url);
    setViewerUserObj(userObj || null);
    setIsViewerOpen(true);
  };

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [selectedProfileUser, setSelectedProfileUser] = useState<UserDataRow | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedDeleteUser, setSelectedDeleteUser] = useState<UserDataRow | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedEditUser, setSelectedEditUser] = useState<UserDataRow | null>(null);
  const [isBanModalOpen, setIsBanModalOpen] = useState(false);
  const [selectedBanUser, setSelectedBanUser] = useState<UserDataRow | null>(null);
  const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false);
  const [selectedSuspendUser, setSelectedSuspendUser] = useState<UserDataRow | null>(null);

  const [activeDropdownUser, setActiveDropdownUser] = useState<UserDataRow | null>(null);
  const [dropdownCoords, setDropdownCoords] = useState<{ top: number; left: number } | null>(null);
  const [animateDropdown, setAnimateDropdown] = useState(false);

  const getUserDbInstance = (projData: any) => {
    if (projData && projData.projectId && projData.apiKey && !projData.apiKey.includes("Dummy")) {
      try {
        const { db: uDb } = getOrInitUserFirebaseApp({
          projectId: projData.projectId,
          apiKey: projData.apiKey,
          authDomain: projData.authDomain,
          storageBucket: projData.storageBucket,
          messagingSenderId: projData.messagingSenderId,
          appId: projData.appId,
        });
        return uDb;
      } catch (err) {
        console.warn("Unable to init live user SDK DB:", err);
      }
    }
    return null;
  };

  const handleOpenProfile = (user: UserDataRow) => {
    setSelectedProfileUser(user);
    setIsProfileModalOpen(true);
  };

  const handleCloseProfile = () => {
    setIsProfileModalOpen(false);
    setSelectedProfileUser(null);
  };

  const handleDeleteUserClick = (user: UserDataRow) => {
    setSelectedDeleteUser(user);
    setIsDeleteModalOpen(true);
  };

  const handleCloseDelete = () => {
    setIsDeleteModalOpen(false);
    setSelectedDeleteUser(null);
  };

  const handleEditUserClick = (user: UserDataRow) => {
    setSelectedEditUser(user);
    setIsEditModalOpen(true);
  };

  const handleCloseEdit = () => {
    setIsEditModalOpen(false);
    setSelectedEditUser(null);
  };

  const handleBanUserClick = (user: UserDataRow) => {
    setSelectedBanUser(user);
    setIsBanModalOpen(true);
  };

  const handleCloseBan = () => {
    setIsBanModalOpen(false);
    setSelectedBanUser(null);
  };

  const handleSuspendUserClick = (user: UserDataRow) => {
    setSelectedSuspendUser(user);
    setIsSuspendModalOpen(true);
  };

  const handleCloseSuspend = () => {
    setIsSuspendModalOpen(false);
    setSelectedSuspendUser(null);
  };

  const handleUserDeleted = (userId: string) => {
    setUsersList((prev) => prev.filter((u) => u.id !== userId));
  };

  const handleUserUpdated = (updatedUser: UserDataRow) => {
    setUsersList((prev) =>
      prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
    );
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest(".more-dropdown-menu") || target.closest(".more-btn")) {
        return;
      }
      setAnimateDropdown(false);
      setTimeout(() => {
        setActiveDropdownUser(null);
        setDropdownCoords(null);
      }, 200);
    };
    if (activeDropdownUser) {
      document.addEventListener("click", handleClickOutside);
      return () => document.removeEventListener("click", handleClickOutside);
    }
  }, [activeDropdownUser]);

  useEffect(() => {
    setIsLoading(loading || (dataLoading && !hasLoadedOnce));
  }, [loading, dataLoading, hasLoadedOnce]);

  // Step 1: Find project info and configured users path
  useEffect(() => {
    let isMounted = true;
    let unsubController: (() => void) | null = null;

    const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
      if (currentUser && isMounted) {
        try {
          let uName = currentUser.email?.split("@")[0] || "user";
          const q = query(collection(db, "users"), where("uid", "==", currentUser.uid));
          const querySnapshot = await getDocs(q);
          if (!querySnapshot.empty) {
            const userData = querySnapshot.docs[0].data();
            if (userData.username) uName = userData.username;
          }
          if (isMounted) setCurrentUsername(uName);

          let targetDocId = rawProjectId;
          const projRef = doc(db, "users", uName, "projects", rawProjectId);
          const projSnap = await getDoc(projRef);

          if (projSnap.exists()) {
            targetDocId = projSnap.id;
            const pData = projSnap.data();
            if (isMounted) {
              setProjectData(pData);
              setUserDb(getUserDbInstance(pData));
              setActualProjectId(targetDocId);
            }
          } else {
            const qProj = query(collection(db, "users", uName, "projects"), where("projectId", "==", rawProjectId));
            const qSnap = await getDocs(qProj);
            if (!qSnap.empty) {
              targetDocId = qSnap.docs[0].id;
              const pData = qSnap.docs[0].data();
              if (isMounted) {
                setProjectData(pData);
                setUserDb(getUserDbInstance(pData));
                setActualProjectId(targetDocId);
              }
            } else if (isMounted) {
              setProjectNotFound(true);
              setLoading(false);
              setDataLoading(false);
              return;
            }
          }

          let controllerFound = false;
          if (collectionPath) {
             if (isMounted) setUserPath(collectionPath);
             controllerFound = true;
          } else if (controllerId) {
             const docRef = doc(db, "users", uName, "projects", targetDocId, "controller", controllerId);
             const docSnap = await getDoc(docRef);

             if (docSnap.exists()) {
                const data = docSnap.data();
                if (data.path && isMounted) setUserPath(data.path.trim());
                if (data.name && isMounted) setDynamicTitle(data.name.trim());
                if (data.id && isMounted) {
                   setBaseControllerId(data.id.replace("preset_", "").trim());
                }
                controllerFound = true;
             } else {
                const controllersQuery = query(
                  collection(db, "users", uName, "projects", targetDocId, "controller"),
                  where("path", "==", controllerId)
                );
                const querySnap = await getDocs(controllersQuery);
                if (!querySnap.empty) {
                   const data = querySnap.docs[0].data();
                   if (data.path && isMounted) setUserPath(data.path.trim());
                   if (data.name && isMounted) setDynamicTitle(data.name.trim());
                   if (data.id && isMounted) {
                      setBaseControllerId(data.id.replace("preset_", "").trim());
                   }
                   controllerFound = true;
                }
             }
          } else {
             const controllerCollRef = collection(db, "users", uName, "projects", targetDocId, "controller");
             const snapshot = await getDocs(controllerCollRef);
             let foundPath = "";
             let foundName = "";
             let foundId = "";
             snapshot.forEach((docSnap: any) => {
               const data = docSnap.data();
               const nameLower = (data.name || "").toLowerCase();
               const pathLower = (data.path || "").toLowerCase();
               const idVal = (data.id || "").toLowerCase();
               if (idVal === "users" || idVal.includes("user") || nameLower.includes("user") || pathLower.includes("user")) {
                 if (data.path) foundPath = data.path.trim();
                 if (data.name) foundName = data.name.trim();
                 if (data.id) foundId = data.id.replace("preset_", "").trim();
               }
             });
             if (foundPath) {
               if (isMounted) {
                 setUserPath(foundPath);
                 setDynamicTitle(foundName);
                 setBaseControllerId(foundId);
               }
               controllerFound = true;
             }
          }

          if (!controllerFound && isMounted) {
             router.replace(`/projects/${rawProjectId}/add-controller`);
             return;
          }
        } catch (err) {
          console.error("Error fetching project data:", err);
        } finally {
          if (isMounted) setLoading(false);
        }
      } else {
        if (isMounted) {
          router.replace("/features");
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
      if (unsubController) unsubController();
    };
  }, [rawProjectId, router, controllerId]);

  // Step 2: Subscribe to real user data from both userDb and Bengal Admin central project database docs path with sync latch
  useEffect(() => {
    if (!userPath || !currentUsername) return;
    setDataLoading(true);
    setHasLoadedOnce(false);
    setFetchError("");

    let liveUsers: UserDataRow[] = [];
    let adminDbUsers: UserDataRow[] = [];
    let liveLoaded = false;
    let adminLoaded = false;

    const handleNewUserNotification = (newUser: UserDataRow) => {
      console.log("[PushNotif] New user event detected:", newUser);
      const usersNotif = (projectData as any)?.notificationSettings?.users;
      const isEnabled = usersNotif
        ? usersNotif.addNewUserPushNotif !== false
        : (projectData as any)?.addNewUserPushNotif !== false;

      console.log("[PushNotif] isEnabled:", isEnabled, "Permission:", typeof window !== "undefined" ? Notification.permission : "N/A");

      if (typeof window === "undefined" || !("Notification" in window)) return;
      if (Notification.permission !== "granted") return;

      const displayName =
        newUser.name ||
        newUser.username ||
        newUser.fullName ||
        newUser.displayName ||
        newUser.email ||
        newUser.phone ||
        newUser.id ||
        "New User";

      try {
        playNotificationSound();

        const notifTitle = `Bengal Admin • New User Registered`;
        const notifBody = `User: ${displayName}\nController: ${dynamicTitle}\nProject: ${rawProjectId}`;

        const notif = new Notification(notifTitle, {
          body: notifBody,
          icon: "/favicon.webp",
          badge: "/favicon.webp",
          tag: `new-user-${newUser.id}-${Date.now()}`,
          requireInteraction: false,
        });

        notif.onclick = () => {
          window.focus();
          notif.close();
        };
      } catch (err) {
        console.error("Error triggering push notification:", err);
      }
    };

    const updateCombinedData = () => {
      const map = new Map<string, UserDataRow>();
      liveUsers.forEach((u) => map.set(u.id, { ...u }));
      adminDbUsers.forEach((u) => {
        const existing = map.get(u.id);
        if (existing) {
          map.set(u.id, { ...existing, ...u });
        } else {
          map.set(u.id, { ...u });
        }
      });
      const combined = Array.from(map.values());
      setUsersList(combined);

      if ((liveLoaded && adminLoaded) || combined.length > 0) {
        setDataLoading(false);
        setHasLoadedOnce(true);
      }
    };

    let unsubLive: (() => void) = () => {};
    if (userDb) {
      unsubLive = subscribeToUserData(
        userPath,
        (data) => {
          liveUsers = data;
          liveLoaded = true;
          updateCombinedData();
        },
        (err) => {
          console.warn("Live userDb subscription warning:", err);
          setFetchError(formatFirestoreError(err, "Failed to fetch user data."));
          liveLoaded = true;
          updateCombinedData();
        },
        {
          onUserAdded: (newUser) => {
            handleNewUserNotification(newUser);
          },
        },
        userDb
      );
    } else {
      liveLoaded = true;
    }

    let isInitialAdmin = true;
    const docIdToUse = actualProjectId || rawProjectId;
    const adminDocsRef = collection(db, "users", currentUsername, "projects", docIdToUse, "db_collections", userPath, "docs");
    const unsubAdmin = onSnapshot(
      adminDocsRef,
      (snapshot: any) => {
        adminDbUsers = snapshot.docs.map((d: any) => ({
          id: d.id,
          ...d.data(),
        }));

        if (isInitialAdmin) {
          isInitialAdmin = false;
        } else {
          snapshot.docChanges().forEach((change: any) => {
            if (change.type === "added") {
              const newUser = { id: change.doc.id, ...change.doc.data() };
              handleNewUserNotification(newUser);
            }
          });
        }

        adminLoaded = true;
        updateCombinedData();
      },
      (err: any) => {
        console.warn("Admin db docs subscription warning:", err);
        adminLoaded = true;
        updateCombinedData();
      }
    );

    return () => {
      unsubLive();
      unsubAdmin();
    };
  }, [userPath, userDb, currentUsername, rawProjectId, actualProjectId, projectData, dynamicTitle]);

  const formatDate = (val: any) => {
    if (!val) return "N/A";
    try {
      if (typeof val === "object" && typeof val.toDate === "function") {
        return val.toDate().toLocaleString();
      }
      if (val instanceof Date) {
        return val.toLocaleString();
      }
      if (typeof val === "object" && val !== null) {
        const secs = val.seconds ?? val._seconds;
        const nanos = val.nanoseconds ?? val._nanoseconds ?? 0;
        if (typeof secs === "number") {
          const millis = secs * 1000 + nanos / 1000000;
          const d = new Date(millis);
          if (!isNaN(d.getTime())) {
            return d.toLocaleString();
          }
        }
      }
      if (typeof val === "number") {
        const d = new Date(val < 10000000000 ? val * 1000 : val);
        if (!isNaN(d.getTime())) {
          return d.toLocaleString();
        }
      }
      if (typeof val === "string") {
        const d = new Date(val);
        if (!isNaN(d.getTime())) {
          return d.toLocaleString();
        }
      }
    } catch {
      // fallback
    }
    return String(val);
  };

  const formatCellValue = (key: string, val: any) => {
    if (val === null || val === undefined) return "N/A";

    // Universal date / time detection for any cell containing ISO strings or date objects
    if (
      val instanceof Date ||
      (typeof val === "object" && typeof val.toDate === "function") ||
      (typeof val === "object" && val !== null && (val.seconds !== undefined || val._seconds !== undefined))
    ) {
      return formatDate(val);
    }

    if (typeof val === "string") {
      if ((val.includes("T") && val.includes("Z")) || (/^\d{4}-\d{2}-\d{2}/.test(val) && !isNaN(Date.parse(val)))) {
        const parsed = new Date(val);
        if (!isNaN(parsed.getTime())) {
          return parsed.toLocaleString();
        }
      }
    }

    const lowerKey = key.toLowerCase();
    if (lowerKey.includes("date") || lowerKey.includes("time") || lowerKey.includes("at") || lowerKey.includes("joined") || lowerKey.includes("login") || lowerKey.includes("timestamp")) {
      return formatDate(val);
    }

    if (typeof val === "boolean") {
      return val ? "true" : "false";
    }
    if (typeof val === "object") {
      return JSON.stringify(val);
    }
    return String(val);
  };

  const dynamicColumns = useMemo(() => {
    const keysSet = new Set<string>();
    usersList.forEach((user) => {
      Object.keys(user).forEach((k) => {
        if (k !== "id") {
          keysSet.add(k);
        }
      });
    });
    const allKeys = Array.from(keysSet);

    const avatarKeys = allKeys.filter((k) => /avatar|profile|photo|picture|icon|logo/i.test(k));
    const nameKeys = allKeys.filter((k) => !avatarKeys.includes(k) && /name|title|fullname|display/i.test(k));
    const identifierKeys = allKeys.filter((k) => !avatarKeys.includes(k) && !nameKeys.includes(k) && /username|email|mail|user|handle/i.test(k));
    const dateKeys = allKeys.filter((k) => !avatarKeys.includes(k) && !nameKeys.includes(k) && !identifierKeys.includes(k) && /date|time|at|joined|created|updated|login|age/i.test(k));
    const flagKeys = allKeys.filter((k) => !avatarKeys.includes(k) && !nameKeys.includes(k) && !identifierKeys.includes(k) && !dateKeys.includes(k) && (/is|has|active|banned|suspended|status|flag/i.test(k) || typeof usersList[0]?.[k] === "boolean"));
    const otherKeys = allKeys.filter((k) => !avatarKeys.includes(k) && !nameKeys.includes(k) && !identifierKeys.includes(k) && !dateKeys.includes(k) && !flagKeys.includes(k));

    return [...avatarKeys, ...nameKeys, ...identifierKeys, ...otherKeys, ...dateKeys, ...flagKeys];
  }, [usersList]);

  const formatColumnHeader = (key: string) => {
    return key.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase());
  };

  const getUserDisplayName = (user: UserDataRow) => {
    return user.name || user.fullName || user.displayName || user.username || "User";
  };

  const getUserUsername = (user: UserDataRow) => {
    return user.username || user.name || "";
  };

  const isReady = hasLoadedOnce && !loading && !dataLoading;

  if (!isReady) {
    return (
      <div className="space-y-8 pb-12 animate-pulse">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
          <div className="space-y-2">
            <div className="w-48 h-8 bg-zinc-800/80 rounded-md"></div>
            <div className="w-32 h-3 bg-zinc-800/60 rounded-md"></div>
            <div className="w-64 h-4 bg-zinc-800/40 rounded-md"></div>
          </div>
        </div>
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <div className="w-12 h-4 bg-zinc-800/80 rounded"></div>
            <div className="w-32 h-4 bg-zinc-800/60 rounded"></div>
            <div className="w-48 h-4 bg-zinc-800/50 rounded"></div>
            <div className="w-20 h-4 bg-zinc-800/40 rounded"></div>
          </div>
          <div className="space-y-3 pt-2">
            <div className="w-full h-12 bg-zinc-800/40 rounded-md"></div>
            <div className="w-full h-12 bg-zinc-800/30 rounded-md"></div>
            <div className="w-full h-12 bg-zinc-800/20 rounded-md"></div>
          </div>
        </div>
      </div>
    );
  }

  if (projectNotFound) {
    return <ProjectNotFound projectId={rawProjectId} />;
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {dynamicTitle}
          </h1>
          <p className="text-[11px] font-mono text-zinc-500 mt-1.5 uppercase tracking-wider">
            CONTROLLER ID: <span className="text-blue-400">{baseControllerId}</span>
          </p>
          <p className="text-xs text-zinc-400 mt-1">
            Manage data for project <span className="text-zinc-200 font-mono">{projectData?.projectId || rawProjectId}</span>.
          </p>
        </div>
      </div>

      {/* Main Data Container */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-6 space-y-6 shadow-xl">
        {fetchError && (
          <div className="p-4 rounded-md bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
        )}

        {usersList.length === 0 ? (
          !hasLoadedOnce || dataLoading ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-xs text-zinc-500 animate-pulse">Loading records...</p>
            </div>
          ) : (
            <div className="py-16 text-center space-y-3 border border-dashed border-zinc-800 rounded-md">
              <img
                src="/images/empty_data.gif"
                alt="No usersFound"
                className="w-28 h-28 sm:w-32 sm:h-32 mx-auto object-contain opacity-90 select-none pointer-events-none drop-shadow-md"
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                onDragStart={(e) => e.preventDefault()}
              />
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">No {controllerName ? controllerName.toLowerCase() : "users"} found</p>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  No records found for this project yet.
                </p>
              </div>
            </div>
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 text-xs font-semibold text-zinc-400 bg-zinc-950/60">
                  <th className="py-3 px-4 w-16 border-r border-zinc-800">SL</th>
                  {dynamicColumns.map((key) => (
                    <th key={key} className="py-3 px-4 border-r border-zinc-800 whitespace-nowrap">
                      {formatColumnHeader(key)}
                    </th>
                  ))}
                  <th className="py-3 px-4 w-28 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 text-xs font-mono">
                {usersList.map((userDoc, index) => {
                  const name = getUserDisplayName(userDoc);

                  return (
                    <tr
                      key={userDoc.id}
                      className="hover:bg-zinc-800/40 transition-colors"
                      style={{ backgroundColor: index % 2 === 0 ? "#0E0E10" : "#0B0B0D" }}
                    >
                      <td className="py-3.5 px-4 font-bold text-zinc-400 align-middle w-16 border-r border-zinc-800">
                        {index + 1}
                      </td>
                      {dynamicColumns.map((key) => {
                        const val = userDoc[key];
                        const displayVal = formatCellValue(key, val);
                        const isPrimary = key === "name" || key === "fullName" || key === "displayName" || key === "email";
                        const detectedImg = typeof val === "string" ? detectImageUrl(val) : null;
                        const isAvatarField = /avatar|profile|photo|picture|icon|logo/i.test(key) || !!detectedImg;

                        return (
                          <td
                            key={key}
                            className={`py-3.5 px-4 align-middle border-r border-zinc-800 whitespace-nowrap ${
                              isPrimary ? "font-bold text-white" : "text-zinc-300"
                            }`}
                            title={String(val ?? "")}
                          >
                            {detectedImg ? (
                              isVideoUrl(detectedImg) ? (
                                <div
                                  className="w-9 h-9 rounded-full overflow-hidden border border-zinc-700 cursor-pointer hover:opacity-90 transition-opacity relative group"
                                  title="Click to view full screen"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setViewerPhotoUrl(detectedImg);
                                    setViewerUserObj(userDoc);
                                    setIsViewerOpen(true);
                                  }}
                                >
                                  <video
                                    src={detectedImg}
                                    autoPlay
                                    loop
                                    muted
                                    playsInline
                                    className="w-full h-full object-cover pointer-events-none"
                                  />
                                </div>
                              ) : (
                                <img
                                  src={detectedImg}
                                  alt={String(name || "User")}
                                  title="Click to view full screen"
                                  className="w-9 h-9 rounded-full object-cover border border-zinc-700 cursor-pointer hover:opacity-90 transition-opacity"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setViewerPhotoUrl(detectedImg);
                                    setViewerUserObj(userDoc);
                                    setIsViewerOpen(true);
                                  }}
                                />
                              )
                            ) : (
                              displayVal
                            )}
                          </td>
                        );
                      })}
                      <td className="py-3.5 px-4 align-middle text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const rect = e.currentTarget.getBoundingClientRect();
                            if (activeDropdownUser?.id === userDoc.id) {
                              setAnimateDropdown(false);
                              setTimeout(() => {
                                setActiveDropdownUser(null);
                                setDropdownCoords(null);
                              }, 200);
                            } else {
                              setDropdownCoords({
                                top: rect.bottom + 6,
                                left: rect.left - 20,
                              });
                              setActiveDropdownUser(userDoc);
                              requestAnimationFrame(() => setAnimateDropdown(true));
                            }
                          }}
                          className="px-3 py-1.5 rounded-md bg-zinc-900/80 border border-zinc-800 hover:border-zinc-600 hover:bg-zinc-800 text-zinc-200 hover:text-white text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 justify-center shadow-sm group more-btn"
                        >
                          <MoreHorizontal className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" />
                          <span>More</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Action Dropdown Menu */}
      {activeDropdownUser && dropdownCoords && (
        <div
          className={`fixed z-50 w-40 bg-zinc-900 border border-zinc-800 rounded-lg shadow-2xl py-1 text-left font-sans transform transition-[opacity,transform] duration-200 ease-out origin-top more-dropdown-menu ${
            animateDropdown ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 -translate-y-1 pointer-events-none"
          }`}
          style={{ top: `${dropdownCoords.top}px`, left: `${dropdownCoords.left}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const u = activeDropdownUser;
              setTimeout(() => {
                setActiveDropdownUser(null);
                setDropdownCoords(null);
                handleOpenProfile(u);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer text-left"
          >
            <User className="w-4 h-4 text-zinc-400 hover:text-white transition-colors" />
            <span className="truncate">Profile</span>
          </button>
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const u = activeDropdownUser;
              setTimeout(() => {
                setActiveDropdownUser(null);
                setDropdownCoords(null);
                handleEditUserClick(u);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer border-t border-zinc-800 text-left"
          >
            <Edit3 className="w-4 h-4 text-zinc-400 hover:text-white transition-colors" />
            <span className="truncate">Edit</span>
          </button>
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const u = activeDropdownUser;
              setTimeout(() => {
                setActiveDropdownUser(null);
                setDropdownCoords(null);
                handleDeleteUserClick(u);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-red-400 hover:text-red-300 hover:bg-zinc-800 grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer border-t border-zinc-800 text-left"
          >
            <Trash2 className="w-4 h-4 text-red-400 hover:text-red-300 transition-colors" />
            <span className="truncate">Delete User</span>
          </button>
          {(() => {
            const isUserBanned = activeDropdownUser ? Boolean(activeDropdownUser.isBanned ?? activeDropdownUser.banned ?? false) : false;
            return (
              <button
                onClick={() => {
                  setAnimateDropdown(false);
                  const u = activeDropdownUser;
                  setTimeout(() => {
                    setActiveDropdownUser(null);
                    setDropdownCoords(null);
                    handleBanUserClick(u);
                  }, 200);
                }}
                className={`w-full px-3.5 py-2 text-xs grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer border-t border-zinc-800 text-left ${
                  isUserBanned
                    ? "text-emerald-400 hover:text-emerald-300 hover:bg-zinc-800"
                    : "text-orange-400 hover:text-orange-300 hover:bg-zinc-800"
                }`}
              >
                {isUserBanned ? (
                  <>
                    <ShieldCheck className="w-4 h-4 text-emerald-400 hover:text-emerald-300 transition-colors" />
                    <span className="truncate">Unban User</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4 text-orange-400 hover:text-orange-300 transition-colors" />
                    <span className="truncate">Ban User</span>
                  </>
                )}
              </button>
            );
          })()}
          {(() => {
            const isUserSuspended = activeDropdownUser ? Boolean(activeDropdownUser.isSuspended ?? activeDropdownUser.suspended ?? false) : false;
            return (
              <button
                onClick={() => {
                  setAnimateDropdown(false);
                  const u = activeDropdownUser;
                  setTimeout(() => {
                    setActiveDropdownUser(null);
                    setDropdownCoords(null);
                    handleSuspendUserClick(u);
                  }, 200);
                }}
                className={`w-full px-3.5 py-2 text-xs grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer border-t border-zinc-800 text-left ${
                  isUserSuspended
                    ? "text-emerald-400 hover:text-emerald-300 hover:bg-zinc-800"
                    : "text-amber-400 hover:text-amber-300 hover:bg-zinc-800"
                }`}
              >
                {isUserSuspended ? (
                  <>
                    <UserCheck className="w-4 h-4 text-emerald-400 hover:text-emerald-300 transition-colors" />
                    <span className="truncate">Unsuspend User</span>
                  </>
                ) : (
                  <>
                    <UserX className="w-4 h-4 text-amber-400 hover:text-amber-300 transition-colors" />
                    <span className="truncate">Suspend User</span>
                  </>
                )}
              </button>
            );
          })()}
        </div>
      )}

      {/* User Profile Details Modal */}
      <UserProfileModal
        isOpen={isProfileModalOpen}
        onClose={handleCloseProfile}
        user={selectedProfileUser}
        allColumns={dynamicColumns}
        onViewPhoto={handleViewPhoto}
      />

      {/* Delete User Confirmation Modal */}
      <DeleteUserModal
        isOpen={isDeleteModalOpen}
        onClose={handleCloseDelete}
        user={selectedDeleteUser}
        userPath={userPath}
        onDeleted={handleUserDeleted}
        userDb={userDb}
        currentUsername={currentUsername}
        rawProjectId={rawProjectId}
        onViewPhoto={handleViewPhoto}
      />

      {/* Edit User Modal */}
      <EditUserModal
        isOpen={isEditModalOpen}
        onClose={handleCloseEdit}
        user={selectedEditUser}
        userPath={userPath}
        onUpdated={handleUserUpdated}
        userDb={userDb}
        currentUsername={currentUsername}
        rawProjectId={rawProjectId}
        allColumns={dynamicColumns}
        onViewPhoto={handleViewPhoto}
      />

      {/* Ban / Unban Modal */}
      <BanUnbanModal
        isOpen={isBanModalOpen}
        onClose={handleCloseBan}
        user={selectedBanUser}
        userPath={userPath}
        onUpdated={handleUserUpdated}
        userDb={userDb}
        currentUsername={currentUsername}
        rawProjectId={rawProjectId}
        onViewPhoto={handleViewPhoto}
      />

      {/* Suspend / Unsuspend Modal */}
      <SuspendUnsuspendModal
        isOpen={isSuspendModalOpen}
        onClose={handleCloseSuspend}
        user={selectedSuspendUser}
        userPath={userPath}
        onUpdated={handleUserUpdated}
        userDb={userDb}
        currentUsername={currentUsername}
        rawProjectId={rawProjectId}
        onViewPhoto={handleViewPhoto}
      />

      {/* Full Screen Image/Video/Media Viewer Modal */}
      <ImageProfileIconView
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        photoURL={viewerPhotoUrl}
        user={viewerUserObj}
      />
    </div>
  );
}

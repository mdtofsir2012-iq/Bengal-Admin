"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Users, UserPlus, UserX, UserCog, UploadCloud, Lock, ShieldAlert, Loader2, Check, AlertTriangle, ChevronDown } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, setDoc, collection, query, where, getDocs } from "firebase/firestore";

// Extensible type definition for User Notification Settings
export interface UserNotificationSettings {
  addNewUserPushNotif: boolean;
  addNewUserInAppNotif?: boolean;
  deleteUserPushNotif: boolean;
  deleteUserInAppNotif?: boolean;
  profileUserPushNotif?: boolean;
  profileUserInAppNotif?: boolean;
  batchUserPushNotif?: boolean;
  batchUserInAppNotif?: boolean;
  suspendUserPushNotif: boolean;
  suspendUserInAppNotif?: boolean;
  banUserPushNotif: boolean;
  banUserInAppNotif?: boolean;
}

interface UsersNotificationProps {
  projectId?: string;
}

export default function UsersNotification({ projectId }: UsersNotificationProps) {
  const params = useParams();
  const rawProjectId = projectId || (params?.project_id as string) || "demo_project";

  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [saveSuccessKey, setSaveSuccessKey] = useState<string | null>(null);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [username, setUsername] = useState<string>("user");

  // State for main section dropdown and sub-cards
  const [isUsersNotifSectionOpen, setIsUsersNotifSectionOpen] = useState(true);
  const [isAddNewUserOpen, setIsAddNewUserOpen] = useState(false);
  const [isDeleteUserOpen, setIsDeleteUserOpen] = useState(false);
  const [isProfileUserOpen, setIsProfileUserOpen] = useState(false);
  const [isBatchUserOpen, setIsBatchUserOpen] = useState(false);
  const [isSuspendUserOpen, setIsSuspendUserOpen] = useState(false);
  const [isBanUserOpen, setIsBanUserOpen] = useState(false);

  // State for user notification settings (Default in-app to TRUE)
  const [settings, setSettings] = useState<UserNotificationSettings>({
    addNewUserPushNotif: false,
    addNewUserInAppNotif: true,
    deleteUserPushNotif: false,
    deleteUserInAppNotif: true,
    profileUserPushNotif: false,
    profileUserInAppNotif: true,
    batchUserPushNotif: false,
    batchUserInAppNotif: true,
    suspendUserPushNotif: false,
    suspendUserInAppNotif: true,
    banUserPushNotif: false,
    banUserInAppNotif: true,
  });

  // Fetch saved notification preferences from Firestore
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
      if (currentUser) {
        try {
          let uName = currentUser.email?.split("@")[0] || "user";
          const q = query(collection(db, "users"), where("uid", "==", currentUser.uid));
          const querySnapshot = await getDocs(q);
          if (!querySnapshot.empty) {
            const userData = querySnapshot.docs[0].data();
            if (userData.username) uName = userData.username;
          }
          setUsername(uName);

          const projRef = doc(db, "users", uName, "projects", rawProjectId);
          const projSnap = await getDoc(projRef);

          if (projSnap.exists()) {
            const data = projSnap.data();
            if (data?.notificationSettings?.users) {
              const uNotif = data.notificationSettings.users;
              setSettings((prev) => ({
                ...prev,
                addNewUserPushNotif: uNotif.addNewUserPushNotif ?? false,
                addNewUserInAppNotif: uNotif.addNewUserInAppNotif ?? true,
                deleteUserPushNotif: uNotif.deleteUserPushNotif ?? false,
                deleteUserInAppNotif: uNotif.deleteUserInAppNotif ?? true,
                profileUserPushNotif: uNotif.profileUserPushNotif ?? uNotif.roleUserPushNotif ?? false,
                profileUserInAppNotif: uNotif.profileUserInAppNotif ?? uNotif.roleUserInAppNotif ?? true,
                batchUserPushNotif: uNotif.batchUserPushNotif ?? false,
                batchUserInAppNotif: uNotif.batchUserInAppNotif ?? true,
                suspendUserPushNotif: uNotif.suspendUserPushNotif ?? false,
                suspendUserInAppNotif: uNotif.suspendUserInAppNotif ?? true,
                banUserPushNotif: uNotif.banUserPushNotif ?? false,
                banUserInAppNotif: uNotif.banUserInAppNotif ?? true,
                ...uNotif,
              }));
            }
          }
        } catch (err) {
          console.error("Error fetching user notification preferences:", err);
        } finally {
          setLoading(false);
        }
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [rawProjectId]);

  // Request browser Push Notification permission
  const requestBrowserPermission = async (): Promise<boolean> => {
    setPermissionError(null);

    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermissionError("This browser does not support desktop push notifications.");
      return false;
    }

    if (Notification.permission === "granted") {
      return true;
    }

    if (Notification.permission === "denied") {
      setPermissionError(
        "Notification permission is blocked in your browser settings. Please allow notifications for this website to enable push alerts."
      );
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        return true;
      } else {
        setPermissionError(
          "Notification permission was denied. Please allow notifications in your browser to turn on this alert."
        );
        return false;
      }
    } catch (err) {
      console.error("Error requesting notification permission:", err);
      setPermissionError("Failed to request browser notification permission.");
      return false;
    }
  };

  // Handler to toggle a specific user notification setting and save to Firestore
  const handleToggle = async (key: keyof UserNotificationSettings, currentValue: boolean) => {
    setPermissionError(null);
    const newValue = !currentValue;

    // If turning ON push notification, request browser Notification permission first
    if (key.toString().includes("PushNotif") && newValue) {
      const granted = await requestBrowserPermission();
      if (!granted) {
        return;
      }
    }

    // Update local state and save to Firestore
    setSettings((prev) => ({ ...prev, [key]: newValue }));
    setSavingKey(key as string);
    setSaveSuccessKey(null);

    try {
      const currentUser = auth.currentUser;
      if (currentUser && username) {
        const projRef = doc(db, "users", username, "projects", rawProjectId);
        await setDoc(
          projRef,
          {
            notificationSettings: {
              users: {
                [key]: newValue,
              },
            },
          },
          { merge: true }
        );
      }
      setSaveSuccessKey(key as string);
      setTimeout(() => {
        setSaveSuccessKey((prev) => (prev === key ? null : prev));
      }, 2500);
    } catch (err) {
      console.error(`Error saving ${key} notification preference:`, err);
      // Revert on error
      setSettings((prev) => ({ ...prev, [key]: currentValue }));
    } finally {
      setSavingKey(null);
    }
  };

  if (loading) {
    return (
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-4 animate-pulse">
        <div className="flex items-center gap-3 border-b border-zinc-800 pb-4">
          <div className="w-5 h-5 bg-zinc-800 rounded"></div>
          <div className="space-y-1.5">
            <div className="w-40 h-5 bg-zinc-800 rounded"></div>
            <div className="w-64 h-3 bg-zinc-800/50 rounded"></div>
          </div>
        </div>
        <div className="space-y-3 pt-2">
          <div className="h-20 bg-zinc-800/30 rounded-md border border-zinc-800/50"></div>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-zinc-900/60 border border-zinc-800 rounded-md transition-all duration-200 hover:border-zinc-700 shadow-xl ${isUsersNotifSectionOpen ? "p-6 space-y-4" : "py-4 px-6"}`}>
      {/* Main Section Header (Clickable Dropdown Toggle) */}
      <div
        onClick={() => setIsUsersNotifSectionOpen((prev) => !prev)}
        className="flex items-center justify-between cursor-pointer group select-none"
      >
        <div className="flex items-center gap-2.5">
          <Users className="w-5 h-5 text-white" />
          <div>
            <h2 className="text-base font-bold text-white tracking-tight group-hover:text-white transition-colors">
              Users Notifications
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Configure alert channels for user-related events in project <span className="font-mono text-zinc-200">{rawProjectId}</span>.
            </p>
          </div>
        </div>
        <ChevronDown className={`w-5 h-5 text-zinc-400 group-hover:text-white transition-transform duration-200 shrink-0 ml-4 ${isUsersNotifSectionOpen ? "rotate-180" : ""}`} />
      </div>

      {/* Solid Divider Line when open (no transition flash) */}
      {isUsersNotifSectionOpen && (
        <div className="border-b border-zinc-800 pt-2" />
      )}

      {/* Collapsible Body */}
      <div className={`overflow-hidden transition-all duration-300 ease-out ${isUsersNotifSectionOpen ? "max-h-[3000px] opacity-100 pt-2" : "max-h-0 opacity-0 pt-0"}`}>
        <div className="space-y-6">
          {/* Permission Warning / Error Banner */}
          {permissionError && (
            <div className="flex items-start gap-3 p-3.5 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-400 animate-fadeIn">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1">
                <span className="font-medium">{permissionError}</span>
              </div>
            </div>
          )}

          {/* Notification Options List */}
          <div className="space-y-4">
            {/* Add New User Group Card */}
            <div className={`bg-zinc-950/60 border border-zinc-800 rounded-lg transition-all duration-200 hover:bg-zinc-900/80 hover:border-zinc-700 ${isAddNewUserOpen ? "p-5 space-y-4" : "py-3 px-4"}`}>
              <div
                onClick={() => setIsAddNewUserOpen((prev) => !prev)}
                className="flex items-center justify-between cursor-pointer group select-none"
              >
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 shrink-0">
                    <UserPlus className="w-5 h-5 text-white" />
                  </div>
                  <div className="space-y-0.5 sm:space-y-1">
                    <h3 className="text-sm font-semibold text-white group-hover:text-white transition-colors">
                      Add New User
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Triggered automatically whenever a new user is added to this project. Select your preferred delivery channels below.
                    </p>
                  </div>
                </div>
                <ChevronDown className={`w-5 h-5 text-zinc-400 group-hover:text-white transition-transform duration-200 shrink-0 ml-4 ${isAddNewUserOpen ? "rotate-180" : ""}`} />
              </div>

              <div className={`overflow-hidden transition-all duration-300 ease-out ${isAddNewUserOpen ? "max-h-96 opacity-100 pt-3" : "max-h-0 opacity-0 pt-0"}`}>
                <div className="pl-0 sm:pl-8.5 space-y-3 pt-1 border-t border-zinc-800/80">
                  <div className="flex items-center justify-between gap-4 py-2">
                    <div className="space-y-0.5">
                      <span className="text-xs font-medium text-zinc-200">Browser Push Notification</span>
                      <p className="text-[11px] text-zinc-400">Receive desktop OS push alerts when the browser is running.</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {savingKey === "addNewUserPushNotif" && <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin text-blue-400" />Saving...</span>}
                      {saveSuccessKey === "addNewUserPushNotif" && <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"><Check className="w-3 h-3 text-emerald-400" />Saved</span>}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.addNewUserPushNotif}
                        disabled={savingKey === "addNewUserPushNotif"}
                        onClick={() => handleToggle("addNewUserPushNotif", settings.addNewUserPushNotif)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-0 ${settings.addNewUserPushNotif ? "bg-blue-600" : "bg-zinc-700/80"}`}
                      >
                        <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${settings.addNewUserPushNotif ? "translate-x-4" : "translate-x-0"}`} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2 border-t border-zinc-800/40">
                    <div className="space-y-0.5">
                      <span className="text-xs font-medium text-zinc-200">In-App Toast Banner</span>
                      <p className="text-[11px] text-zinc-400">Show a real-time toast alert inside the dashboard (except public pages).</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {savingKey === "addNewUserInAppNotif" && <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin text-blue-400" />Saving...</span>}
                      {saveSuccessKey === "addNewUserInAppNotif" && <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"><Check className="w-3 h-3 text-emerald-400" />Saved</span>}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.addNewUserInAppNotif ?? true}
                        disabled={savingKey === "addNewUserInAppNotif"}
                        onClick={() => handleToggle("addNewUserInAppNotif", settings.addNewUserInAppNotif ?? true)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-0 ${(settings.addNewUserInAppNotif ?? true) ? "bg-blue-600" : "bg-zinc-700/80"}`}
                      >
                        <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${(settings.addNewUserInAppNotif ?? true) ? "translate-x-4" : "translate-x-0"}`} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* User Delete Group Card */}
            <div className={`bg-zinc-950/60 border border-zinc-800 rounded-lg transition-all duration-200 hover:bg-zinc-900/80 hover:border-zinc-700 ${isDeleteUserOpen ? "p-5 space-y-4" : "py-3 px-4"}`}>
              <div
                onClick={() => setIsDeleteUserOpen((prev) => !prev)}
                className="flex items-center justify-between cursor-pointer group select-none"
              >
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 shrink-0">
                    <UserX className="w-5 h-5 text-white" />
                  </div>
                  <div className="space-y-0.5 sm:space-y-1">
                    <h3 className="text-sm font-semibold text-white group-hover:text-white transition-colors">
                      User Delete
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Triggered automatically whenever a user is removed or deleted from this project. Select your preferred delivery channels below.
                    </p>
                  </div>
                </div>
                <ChevronDown className={`w-5 h-5 text-zinc-400 group-hover:text-white transition-transform duration-200 shrink-0 ml-4 ${isDeleteUserOpen ? "rotate-180" : ""}`} />
              </div>

              <div className={`overflow-hidden transition-all duration-300 ease-out ${isDeleteUserOpen ? "max-h-96 opacity-100 pt-3" : "max-h-0 opacity-0 pt-0"}`}>
                <div className="pl-0 sm:pl-8.5 space-y-3 pt-1 border-t border-zinc-800/80">
                  <div className="flex items-center justify-between gap-4 py-2">
                    <div className="space-y-0.5">
                      <span className="text-xs font-medium text-zinc-200">Browser Push Notification</span>
                      <p className="text-[11px] text-zinc-400">Receive desktop OS push alerts when a user is deleted.</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {savingKey === "deleteUserPushNotif" && <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin text-blue-400" />Saving...</span>}
                      {saveSuccessKey === "deleteUserPushNotif" && <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"><Check className="w-3 h-3 text-emerald-400" />Saved</span>}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.deleteUserPushNotif}
                        disabled={savingKey === "deleteUserPushNotif"}
                        onClick={() => handleToggle("deleteUserPushNotif", settings.deleteUserPushNotif)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-0 ${settings.deleteUserPushNotif ? "bg-blue-600" : "bg-zinc-700/80"}`}
                      >
                        <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${settings.deleteUserPushNotif ? "translate-x-4" : "translate-x-0"}`} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2 border-t border-zinc-800/40">
                    <div className="space-y-0.5">
                      <span className="text-xs font-medium text-zinc-200">In-App Toast Banner</span>
                      <p className="text-[11px] text-zinc-400">Show a real-time toast alert inside the dashboard when a user is deleted.</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {savingKey === "deleteUserInAppNotif" && <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin text-blue-400" />Saving...</span>}
                      {saveSuccessKey === "deleteUserInAppNotif" && <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"><Check className="w-3 h-3 text-emerald-400" />Saved</span>}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.deleteUserInAppNotif ?? true}
                        disabled={savingKey === "deleteUserInAppNotif"}
                        onClick={() => handleToggle("deleteUserInAppNotif", settings.deleteUserInAppNotif ?? true)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-0 ${(settings.deleteUserInAppNotif ?? true) ? "bg-blue-600" : "bg-zinc-700/80"}`}
                      >
                        <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${(settings.deleteUserInAppNotif ?? true) ? "translate-x-4" : "translate-x-0"}`} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* User Info Updated Group Card */}
            <div className={`bg-zinc-950/60 border border-zinc-800 rounded-lg transition-all duration-200 hover:bg-zinc-900/80 hover:border-zinc-700 ${isProfileUserOpen ? "p-5 space-y-4" : "py-3 px-4"}`}>
              <div
                onClick={() => setIsProfileUserOpen((prev) => !prev)}
                className="flex items-center justify-between cursor-pointer group select-none"
              >
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 shrink-0">
                    <UserCog className="w-5 h-5 text-white" />
                  </div>
                  <div className="space-y-0.5 sm:space-y-1">
                    <h3 className="text-sm font-semibold text-white group-hover:text-white transition-colors">
                      User Info Updated
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Triggered automatically whenever a user's information or profile details are updated.
                    </p>
                  </div>
                </div>
                <ChevronDown className={`w-5 h-5 text-zinc-400 group-hover:text-white transition-transform duration-200 shrink-0 ml-4 ${isProfileUserOpen ? "rotate-180" : ""}`} />
              </div>

              <div className={`overflow-hidden transition-all duration-300 ease-out ${isProfileUserOpen ? "max-h-96 opacity-100 pt-3" : "max-h-0 opacity-0 pt-0"}`}>
                <div className="pl-0 sm:pl-8.5 space-y-3 pt-1 border-t border-zinc-800/80">
                  <div className="flex items-center justify-between gap-4 py-2">
                    <div className="space-y-0.5">
                      <span className="text-xs font-medium text-zinc-200">Browser Push Notification</span>
                      <p className="text-[11px] text-zinc-400">Receive desktop OS push alerts when user information is updated.</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {savingKey === "profileUserPushNotif" && <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin text-blue-400" />Saving...</span>}
                      {saveSuccessKey === "profileUserPushNotif" && <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"><Check className="w-3 h-3 text-emerald-400" />Saved</span>}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.profileUserPushNotif}
                        disabled={savingKey === "profileUserPushNotif"}
                        onClick={() => handleToggle("profileUserPushNotif", settings.profileUserPushNotif ?? false)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-0 ${settings.profileUserPushNotif ? "bg-blue-600" : "bg-zinc-700/80"}`}
                      >
                        <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${settings.profileUserPushNotif ? "translate-x-4" : "translate-x-0"}`} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2 border-t border-zinc-800/40">
                    <div className="space-y-0.5">
                      <span className="text-xs font-medium text-zinc-200">In-App Toast Banner</span>
                      <p className="text-[11px] text-zinc-400">Show a real-time toast alert inside the dashboard when user information is updated.</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {savingKey === "profileUserInAppNotif" && <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin text-blue-400" />Saving...</span>}
                      {saveSuccessKey === "profileUserInAppNotif" && <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"><Check className="w-3 h-3 text-emerald-400" />Saved</span>}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.profileUserInAppNotif ?? true}
                        disabled={savingKey === "profileUserInAppNotif"}
                        onClick={() => handleToggle("profileUserInAppNotif", settings.profileUserInAppNotif ?? true)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-0 ${(settings.profileUserInAppNotif ?? true) ? "bg-blue-600" : "bg-zinc-700/80"}`}
                      >
                        <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${(settings.profileUserInAppNotif ?? true) ? "translate-x-4" : "translate-x-0"}`} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Batch Users Imported Group Card */}
            <div className={`bg-zinc-950/60 border border-zinc-800 rounded-lg transition-all duration-200 hover:bg-zinc-900/80 hover:border-zinc-700 ${isBatchUserOpen ? "p-5 space-y-4" : "py-3 px-4"}`}>
              <div
                onClick={() => setIsBatchUserOpen((prev) => !prev)}
                className="flex items-center justify-between cursor-pointer group select-none"
              >
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 shrink-0">
                    <UploadCloud className="w-5 h-5 text-white" />
                  </div>
                  <div className="space-y-0.5 sm:space-y-1">
                    <h3 className="text-sm font-semibold text-white group-hover:text-white transition-colors">
                      Batch Users Imported
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Triggered automatically whenever multiple users are imported in bulk to this project.
                    </p>
                  </div>
                </div>
                <ChevronDown className={`w-5 h-5 text-zinc-400 group-hover:text-white transition-transform duration-200 shrink-0 ml-4 ${isBatchUserOpen ? "rotate-180" : ""}`} />
              </div>

              <div className={`overflow-hidden transition-all duration-300 ease-out ${isBatchUserOpen ? "max-h-96 opacity-100 pt-3" : "max-h-0 opacity-0 pt-0"}`}>
                <div className="pl-0 sm:pl-8.5 space-y-3 pt-1 border-t border-zinc-800/80">
                  <div className="flex items-center justify-between gap-4 py-2">
                    <div className="space-y-0.5">
                      <span className="text-xs font-medium text-zinc-200">Browser Push Notification</span>
                      <p className="text-[11px] text-zinc-400">Receive desktop OS push alerts when a batch import occurs.</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {savingKey === "batchUserPushNotif" && <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin text-blue-400" />Saving...</span>}
                      {saveSuccessKey === "batchUserPushNotif" && <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"><Check className="w-3 h-3 text-emerald-400" />Saved</span>}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.batchUserPushNotif}
                        disabled={savingKey === "batchUserPushNotif"}
                        onClick={() => handleToggle("batchUserPushNotif", settings.batchUserPushNotif ?? false)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-0 ${settings.batchUserPushNotif ? "bg-blue-600" : "bg-zinc-700/80"}`}
                      >
                        <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${settings.batchUserPushNotif ? "translate-x-4" : "translate-x-0"}`} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2 border-t border-zinc-800/40">
                    <div className="space-y-0.5">
                      <span className="text-xs font-medium text-zinc-200">In-App Toast Banner</span>
                      <p className="text-[11px] text-zinc-400">Show a real-time toast alert inside the dashboard when a batch import happens.</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {savingKey === "batchUserInAppNotif" && <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin text-blue-400" />Saving...</span>}
                      {saveSuccessKey === "batchUserInAppNotif" && <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"><Check className="w-3 h-3 text-emerald-400" />Saved</span>}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.batchUserInAppNotif ?? true}
                        disabled={savingKey === "batchUserInAppNotif"}
                        onClick={() => handleToggle("batchUserInAppNotif", settings.batchUserInAppNotif ?? true)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-0 ${(settings.batchUserInAppNotif ?? true) ? "bg-blue-600" : "bg-zinc-700/80"}`}
                      >
                        <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${(settings.batchUserInAppNotif ?? true) ? "translate-x-4" : "translate-x-0"}`} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* User Suspended Group Card */}
            <div className={`bg-zinc-950/60 border border-zinc-800 rounded-lg transition-all duration-200 hover:bg-zinc-900/80 hover:border-zinc-700 ${isSuspendUserOpen ? "p-5 space-y-4" : "py-3 px-4"}`}>
              <div
                onClick={() => setIsSuspendUserOpen((prev) => !prev)}
                className="flex items-center justify-between cursor-pointer group select-none"
              >
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 shrink-0">
                    <Lock className="w-5 h-5 text-white" />
                  </div>
                  <div className="space-y-0.5 sm:space-y-1">
                    <h3 className="text-sm font-semibold text-white group-hover:text-white transition-colors">
                      User Suspended
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Triggered automatically whenever a user account is suspended or put on hold.
                    </p>
                  </div>
                </div>
                <ChevronDown className={`w-5 h-5 text-zinc-400 group-hover:text-white transition-transform duration-200 shrink-0 ml-4 ${isSuspendUserOpen ? "rotate-180" : ""}`} />
              </div>

              <div className={`overflow-hidden transition-all duration-300 ease-out ${isSuspendUserOpen ? "max-h-96 opacity-100 pt-3" : "max-h-0 opacity-0 pt-0"}`}>
                <div className="pl-0 sm:pl-8.5 space-y-3 pt-1 border-t border-zinc-800/80">
                  <div className="flex items-center justify-between gap-4 py-2">
                    <div className="space-y-0.5">
                      <span className="text-xs font-medium text-zinc-200">Browser Push Notification</span>
                      <p className="text-[11px] text-zinc-400">Receive desktop OS push alerts when a user is suspended.</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {savingKey === "suspendUserPushNotif" && <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin text-blue-400" />Saving...</span>}
                      {saveSuccessKey === "suspendUserPushNotif" && <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"><Check className="w-3 h-3 text-emerald-400" />Saved</span>}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.suspendUserPushNotif}
                        disabled={savingKey === "suspendUserPushNotif"}
                        onClick={() => handleToggle("suspendUserPushNotif", settings.suspendUserPushNotif ?? false)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-0 ${settings.suspendUserPushNotif ? "bg-blue-600" : "bg-zinc-700/80"}`}
                      >
                        <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${settings.suspendUserPushNotif ? "translate-x-4" : "translate-x-0"}`} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2 border-t border-zinc-800/40">
                    <div className="space-y-0.5">
                      <span className="text-xs font-medium text-zinc-200">In-App Toast Banner</span>
                      <p className="text-[11px] text-zinc-400">Show a real-time toast alert inside the dashboard when a user is suspended.</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {savingKey === "suspendUserInAppNotif" && <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin text-blue-400" />Saving...</span>}
                      {saveSuccessKey === "suspendUserInAppNotif" && <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"><Check className="w-3 h-3 text-emerald-400" />Saved</span>}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.suspendUserInAppNotif ?? true}
                        disabled={savingKey === "suspendUserInAppNotif"}
                        onClick={() => handleToggle("suspendUserInAppNotif", settings.suspendUserInAppNotif ?? true)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-0 ${(settings.suspendUserInAppNotif ?? true) ? "bg-blue-600" : "bg-zinc-700/80"}`}
                      >
                        <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${(settings.suspendUserInAppNotif ?? true) ? "translate-x-4" : "translate-x-0"}`} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* User Banned Group Card */}
            <div className={`bg-zinc-950/60 border border-zinc-800 rounded-lg transition-all duration-200 hover:bg-zinc-900/80 hover:border-zinc-700 ${isBanUserOpen ? "p-5 space-y-4" : "py-3 px-4"}`}>
              <div
                onClick={() => setIsBanUserOpen((prev) => !prev)}
                className="flex items-center justify-between cursor-pointer group select-none"
              >
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 shrink-0">
                    <ShieldAlert className="w-5 h-5 text-white" />
                  </div>
                  <div className="space-y-0.5 sm:space-y-1">
                    <h3 className="text-sm font-semibold text-white group-hover:text-white transition-colors">
                      User Banned
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Triggered automatically whenever a user account is permanently banned.
                    </p>
                  </div>
                </div>
                <ChevronDown className={`w-5 h-5 text-zinc-400 group-hover:text-white transition-transform duration-200 shrink-0 ml-4 ${isBanUserOpen ? "rotate-180" : ""}`} />
              </div>

              <div className={`overflow-hidden transition-all duration-300 ease-out ${isBanUserOpen ? "max-h-96 opacity-100 pt-3" : "max-h-0 opacity-0 pt-0"}`}>
                <div className="pl-0 sm:pl-8.5 space-y-3 pt-1 border-t border-zinc-800/80">
                  <div className="flex items-center justify-between gap-4 py-2">
                    <div className="space-y-0.5">
                      <span className="text-xs font-medium text-zinc-200">Browser Push Notification</span>
                      <p className="text-[11px] text-zinc-400">Receive desktop OS push alerts when a user is banned.</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {savingKey === "banUserPushNotif" && <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin text-blue-400" />Saving...</span>}
                      {saveSuccessKey === "banUserPushNotif" && <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"><Check className="w-3 h-3 text-emerald-400" />Saved</span>}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.banUserPushNotif}
                        disabled={savingKey === "banUserPushNotif"}
                        onClick={() => handleToggle("banUserPushNotif", settings.banUserPushNotif ?? false)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-0 ${settings.banUserPushNotif ? "bg-blue-600" : "bg-zinc-700/80"}`}
                      >
                        <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${settings.banUserPushNotif ? "translate-x-4" : "translate-x-0"}`} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2 border-t border-zinc-800/40">
                    <div className="space-y-0.5">
                      <span className="text-xs font-medium text-zinc-200">In-App Toast Banner</span>
                      <p className="text-[11px] text-zinc-400">Show a real-time toast alert inside the dashboard when a user is banned.</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {savingKey === "banUserInAppNotif" && <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin text-blue-400" />Saving...</span>}
                      {saveSuccessKey === "banUserInAppNotif" && <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"><Check className="w-3 h-3 text-emerald-400" />Saved</span>}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.banUserInAppNotif ?? true}
                        disabled={savingKey === "banUserInAppNotif"}
                        onClick={() => handleToggle("banUserInAppNotif", settings.banUserInAppNotif ?? true)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-0 ${(settings.banUserInAppNotif ?? true) ? "bg-blue-600" : "bg-zinc-700/80"}`}
                      >
                        <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${(settings.banUserInAppNotif ?? true) ? "translate-x-4" : "translate-x-0"}`} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

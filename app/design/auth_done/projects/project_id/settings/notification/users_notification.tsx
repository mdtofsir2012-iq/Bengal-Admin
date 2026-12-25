"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Users, Loader2, Check, AlertTriangle, ChevronDown } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, setDoc, collection, query, where, getDocs } from "firebase/firestore";

export interface UserNotificationSettings {
  pushNotif: boolean;
  inAppNotif: boolean;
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

  // Main Section Dropdown State (Default CLOSED)
  const [isSectionOpen, setIsSectionOpen] = useState(false);

  // Settings State (Single Unified User Notification Setting)
  const [settings, setSettings] = useState<UserNotificationSettings>({
    pushNotif: false,
    inAppNotif: true,
  });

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
              // Backwards compatibility fallback
              const resolvedPush = uNotif.pushNotif ?? uNotif.addNewUserPushNotif ?? uNotif.deleteUserPushNotif ?? uNotif.profileUserPushNotif ?? uNotif.suspendUserPushNotif ?? uNotif.banUserPushNotif ?? false;
              const resolvedInApp = uNotif.inAppNotif ?? uNotif.addNewUserInAppNotif ?? uNotif.deleteUserInAppNotif ?? uNotif.profileUserInAppNotif ?? uNotif.suspendUserInAppNotif ?? uNotif.banUserInAppNotif ?? true;
              setSettings({
                pushNotif: Boolean(resolvedPush),
                inAppNotif: Boolean(resolvedInApp),
              });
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

  const handleToggle = async (key: keyof UserNotificationSettings, currentValue: boolean) => {
    setPermissionError(null);
    const newValue = !currentValue;

    if (key === "pushNotif" && newValue) {
      const granted = await requestBrowserPermission();
      if (!granted) {
        return;
      }
    }

    setSettings((prev) => ({ ...prev, [key]: newValue }));
    setSavingKey(key);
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
      setSaveSuccessKey(key);
      setTimeout(() => {
        setSaveSuccessKey((prev) => (prev === key ? null : prev));
      }, 2500);
    } catch (err) {
      console.error(`Error saving ${key} notification preference:`, err);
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
      </div>
    );
  }

  return (
    <div className={`bg-zinc-900/60 border border-zinc-800 rounded-md transition-all duration-200 hover:border-zinc-700 shadow-xl ${isSectionOpen ? "p-6 space-y-4" : "py-4 px-6"}`}>
      {/* Section Header */}
      <div
        onClick={() => setIsSectionOpen((prev) => !prev)}
        className="flex items-center justify-between cursor-pointer group select-none"
      >
        <div className="flex items-center gap-2.5">
          <Users className="w-5 h-5 text-white" />
          <div>
            <h2 className="text-base font-bold text-white tracking-tight group-hover:text-white transition-colors">
              Users Notifications
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Triggered automatically whenever a user is added, deleted, or any profile details inside it are updated in project <span className="font-mono text-zinc-200">{rawProjectId}</span>.
            </p>
          </div>
        </div>
        <ChevronDown className={`w-5 h-5 text-zinc-400 group-hover:text-white transition-transform duration-200 shrink-0 ml-4 ${isSectionOpen ? "rotate-180" : ""}`} />
      </div>

      {isSectionOpen && (
        <div className="border-b border-zinc-800 pt-2" />
      )}

      {/* Collapsible Toggles Body */}
      <div className={`overflow-hidden transition-all duration-300 ease-out ${isSectionOpen ? "max-h-[1000px] opacity-100 pt-2" : "max-h-0 opacity-0 pt-0"}`}>
        <div className="space-y-4">
          {permissionError && (
            <div className="flex items-start gap-3 p-3.5 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-400 animate-fadeIn">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1">
                <span className="font-medium">{permissionError}</span>
              </div>
            </div>
          )}

          {/* Direct Toggles (No Nested Card) */}
          <div className="space-y-3 pt-1">
            {/* Browser Push Toggle */}
            <div className="flex items-center justify-between gap-4 py-2">
              <div className="space-y-0.5">
                <span className="text-xs font-medium text-zinc-200">Browser Push Notification</span>
                <p className="text-[11px] text-zinc-400">Receive desktop OS push alerts for any user addition, deletion, or profile change.</p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                {savingKey === "pushNotif" && <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin text-blue-400" />Saving...</span>}
                {saveSuccessKey === "pushNotif" && <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"><Check className="w-3 h-3 text-emerald-400" />Saved</span>}
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.pushNotif}
                  disabled={savingKey === "pushNotif"}
                  onClick={() => handleToggle("pushNotif", settings.pushNotif)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-0 ${settings.pushNotif ? "bg-blue-600" : "bg-zinc-700/80"}`}
                >
                  <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${settings.pushNotif ? "translate-x-4" : "translate-x-0"}`} />
                </button>
              </div>
            </div>

            {/* In-App Toast Toggle */}
            <div className="flex items-center justify-between gap-4 py-2 border-t border-zinc-800/40">
              <div className="space-y-0.5">
                <span className="text-xs font-medium text-zinc-200">In-App Toast Banner</span>
                <p className="text-[11px] text-zinc-400">Show a real-time toast alert inside the dashboard displaying user name and updated details.</p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                {savingKey === "inAppNotif" && <span className="text-[11px] text-zinc-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin text-blue-400" />Saving...</span>}
                {saveSuccessKey === "inAppNotif" && <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded"><Check className="w-3 h-3 text-emerald-400" />Saved</span>}
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.inAppNotif}
                  disabled={savingKey === "inAppNotif"}
                  onClick={() => handleToggle("inAppNotif", settings.inAppNotif)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-0 ${settings.inAppNotif ? "bg-blue-600" : "bg-zinc-700/80"}`}
                >
                  <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${settings.inAppNotif ? "translate-x-4" : "translate-x-0"}`} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

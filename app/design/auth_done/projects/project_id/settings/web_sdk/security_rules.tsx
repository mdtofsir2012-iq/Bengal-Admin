"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Shield, Save, Check, Copy } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, collection, query, where, getDocs, setDoc, serverTimestamp, onSnapshot } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";
import CodeViewer from "@/components/dashboard/code";

export default function SecurityRulesScreen() {
  const router = useRouter();
  const { setIsLoading } = useLoading();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "demo_project";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [animateErrorModal, setAnimateErrorModal] = useState(false);

  const [actualDocId, setActualDocId] = useState<string>(rawProjectId);
  const [username, setUsername] = useState<string>("user");
  const [securityRules, setSecurityRules] = useState<string>("");
  const [initialRules, setInitialRules] = useState<string>("");

  const hasChanges = (securityRules ?? "") !== (initialRules ?? "");

  useEffect(() => {
    setIsLoading(loading);
  }, [loading, setIsLoading]);

  useEffect(() => {
    if (showErrorModal) {
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    }
  }, [showErrorModal]);

  const closeErrorModal = () => {
    setAnimateErrorModal(false);
    setTimeout(() => {
      setShowErrorModal(false);
      setErrorMessage("");
    }, 300);
  };

  useEffect(() => {
    let unsubSnapshot: (() => void) | null = null;

    const setupListener = async (currentUser: any) => {
      if (!currentUser) {
        router.replace("/features");
        return;
      }

      try {
        let uName = currentUser.email?.split("@")[0] || "user";
        const q = query(collection(db, "users"), where("uid", "==", currentUser.uid));
        const querySnapshot = await getDocs(q);
        if (!querySnapshot.empty) {
          const userData = querySnapshot.docs[0].data();
          if (userData.username) uName = userData.username;
        }
        setUsername(uName);

        let targetDoc = rawProjectId;
        const projRef = doc(db, "users", uName, "projects", rawProjectId);
        const projSnap = await getDoc(projRef);

        if (projSnap.exists()) {
          targetDoc = projSnap.id;
        } else {
          const qProj = query(collection(db, "users", uName, "projects"), where("projectId", "==", rawProjectId));
          const qSnap = await getDocs(qProj);
          if (!qSnap.empty) {
            targetDoc = qSnap.docs[0].id;
          }
        }
        setActualDocId(targetDoc);

        const actualProjRef = doc(db, "users", uName, "projects", targetDoc);
        const defaultRules = "rules_version = '2';\nservice cloud.firestore {\n  match /databases/{database}/documents {\n    match /{document=**} {\n      allow read, write: if request.auth != null;\n    }\n  }\n}";

        if (unsubSnapshot) unsubSnapshot();

        unsubSnapshot = onSnapshot(
          actualProjRef,
          (pSnap) => {
            if (pSnap.exists()) {
              const data = pSnap.data();
              const rules = data.securityRules || defaultRules;
              setSecurityRules(rules);
              setInitialRules(rules);
            } else {
              setSecurityRules(defaultRules);
              setInitialRules(defaultRules);
            }
            setLoading(false);
          },
          (err) => {
            console.error("Error watching security rules:", err);
            setLoading(false);
          }
        );
      } catch (err) {
        console.error("Error fetching Security Rules:", err);
        setLoading(false);
      }
    };

    if (auth.currentUser) {
      setupListener(auth.currentUser);
    }

    const unsubscribeAuth = auth.onAuthStateChanged((currentUser) => {
      if (currentUser) {
        setupListener(currentUser);
      } else {
        router.replace("/features");
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubSnapshot) unsubSnapshot();
    };
  }, [rawProjectId, router]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasChanges) return;
    setSaving(true);
    setSuccessMessage("");

    try {
      const targetDoc = actualDocId || rawProjectId;
      const projRef = doc(db, "users", username, "projects", targetDoc);
      await setDoc(
        projRef,
        {
          securityRules: securityRules,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setInitialRules(securityRules);
      setSuccessMessage("Firestore Security Rules updated successfully!");
      setTimeout(() => setSuccessMessage(""), 4000);
    } catch (err: any) {
      console.error("Error saving security rules:", err);
      setErrorMessage(`Failed to save Security Rules: ${err?.message || "Please check Firestore permissions."}`);
      setShowErrorModal(true);
      setTimeout(() => setAnimateErrorModal(true), 10);
    } finally {
      setSaving(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(securityRules);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="space-y-8 pb-12 animate-pulse">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
          <div className="space-y-2">
            <div className="w-36 h-8 bg-zinc-800/80 rounded-md"></div>
            <div className="w-72 h-4 bg-zinc-800/50 rounded-md"></div>
          </div>
        </div>

        <div className="flex items-center gap-8 border-b border-zinc-800 pb-3">
          <div className="w-20 h-5 bg-zinc-800/80 rounded-md"></div>
          <div className="w-20 h-5 bg-zinc-800/40 rounded-md"></div>
          <div className="w-24 h-5 bg-zinc-800/40 rounded-md"></div>
          <div className="w-24 h-5 bg-zinc-800/40 rounded-md"></div>
          <div className="w-24 h-5 bg-zinc-800/40 rounded-md"></div>
        </div>

        <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-4">
          <div className="w-44 h-5 bg-zinc-800/80 rounded"></div>
          <div className="w-full h-48 bg-zinc-950 border border-zinc-800 rounded-md"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Web SDK
            </h1>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            View and edit your Firebase Web SDK credentials and integration snippet for project <span className="text-zinc-200 font-mono">{rawProjectId}</span>.
          </p>
        </div>
      </div>

      {successMessage && (
        <div className="p-4 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm font-medium flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Header Navigation Tabs */}
      <div className="flex items-center gap-8 border-b border-zinc-800 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <Link
          href={`/projects/${rawProjectId}/settings/web-sdk`}
          className="pb-3 text-sm font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer relative whitespace-nowrap"
        >
          Web SDK
        </Link>
        <Link
          href={`/projects/${rawProjectId}/settings/web-sdk/edit-sdk`}
          className="pb-3 text-sm font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer relative whitespace-nowrap"
        >
          Edit SDK
        </Link>
        <Link
          href={`/projects/${rawProjectId}/settings/web-sdk/security-rules`}
          className="pb-3 text-sm font-semibold text-blue-500 border-b-2 border-blue-500 -mb-[1px] transition-colors cursor-pointer relative whitespace-nowrap"
        >
          Security Rules
        </Link>
        <Link
          href={`/projects/${rawProjectId}/settings/web-sdk/master-security-rules`}
          className="pb-3 text-sm font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer relative whitespace-nowrap"
        >
          Master Security Rules
        </Link>
        <Link
          href={`/projects/${rawProjectId}/settings/web-sdk/project-info`}
          className="pb-3 text-sm font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer relative whitespace-nowrap"
        >
          Project Info
        </Link>
      </div>

      {/* Security Rules Form */}
      <form onSubmit={handleSave} className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-white" />
            <h3 className="text-base font-bold text-white">Firestore Security Rules</h3>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
            Rules Editor
          </label>
          <CodeViewer
            value={securityRules}
            onChange={(val) => setSecurityRules(val)}
            filename="firestore.rules"
            language="Firestore Rules"
            rows={12}
          />
        </div>

        <div className="pt-4 border-t border-zinc-800 flex justify-end">
          <button
            type="submit"
            disabled={saving || !hasChanges}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors shadow-sm ${
              saving || !hasChanges
                ? "bg-[#27272A] text-zinc-500 cursor-not-allowed"
                : "bg-[#1D4ED8] hover:bg-[#1a44c7] text-white cursor-pointer"
            }`}
          >
            {saving ? (
              <div className="flex items-center gap-2">
                <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Saving...</span>
              </div>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

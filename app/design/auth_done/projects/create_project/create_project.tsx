"use client";

import React, { useState } from "react";
import { CheckCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { collection, query, where, getDocs, doc, setDoc, serverTimestamp } from "firebase/firestore";
import CopyPasteFirebaseConfig from "./CopyPasteFirebaseConfig";
import CodeViewer from "@/components/dashboard/code";
import { getSvgIconUrl } from "@/lib/svgIcons";

export default function CreateProjectScreen() {
  const router = useRouter();

  // Active Tab State ("manual" | "copypaste")
  const [activeTab, setActiveTab] = useState<"manual" | "copypaste">("manual");

  // Project Info
  const [projectName, setProjectName] = useState("");
  const [iconUrl, setIconUrl] = useState("");

  // Firebase configuration fields
  const [apiKey, setApiKey] = useState("");
  const [authDomain, setAuthDomain] = useState("");
  const [projectId, setProjectId] = useState("");
  const [storageBucket, setStorageBucket] = useState("");
  const [messagingSenderId, setMessagingSenderId] = useState("");
  const [appId, setAppId] = useState("");
  const [measurementId, setMeasurementId] = useState("");

  // Paste Config Raw Snippet State
  const [pasteText, setPasteText] = useState("");

  // Security Rules field initialized completely blank
  const [securityRules, setSecurityRules] = useState("");

  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const isFormValid = projectName.trim() && projectId.trim() && measurementId.trim() && securityRules.trim();

  const handleParsedConfig = (config: {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
    measurementId: string;
    projectName?: string;
  } | null) => {
    if (!config) {
      setApiKey("");
      setAuthDomain("");
      setProjectId("");
      setStorageBucket("");
      setMessagingSenderId("");
      setAppId("");
      setMeasurementId("");
      setProjectName("");
      return;
    }

    setApiKey(config.apiKey || "");
    setAuthDomain(config.authDomain || "");
    setProjectId(config.projectId || "");
    setStorageBucket(config.storageBucket || "");
    setMessagingSenderId(config.messagingSenderId || "");
    setAppId(config.appId || "");
    setMeasurementId(config.measurementId || "");
    if (config.projectName) {
      setProjectName(config.projectName);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;

    setLoading(true);
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        router.replace("/features");
        return;
      }

      let username = currentUser.email?.split("@")[0] || "user";
      const q = query(collection(db, "users"), where("uid", "==", currentUser.uid));
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) {
        const userData = querySnapshot.docs[0].data();
        if (userData.username) {
          username = userData.username;
        }
      }

      const cleanProjectId = projectId.trim();
      const defaultFolderIcon = getSvgIconUrl("lucide", "folder", "white");
      const finalIconUrl = iconUrl.trim() || defaultFolderIcon;

      // Save project at /users/[username]/projects/[projectId]
      const projectRef = doc(db, "users", username, "projects", cleanProjectId);
      await setDoc(projectRef, {
        projectName: projectName.trim(),
        iconUrl: finalIconUrl,
        apiKey,
        authDomain,
        projectId: cleanProjectId,
        storageBucket,
        messagingSenderId,
        appId,
        measurementId,
        securityRules,
        isVerified: false,
        createdAt: serverTimestamp(),
      });

      setLoading(false);
      setSuccessMessage(`Project saved successfully at /users/${username}/projects/${cleanProjectId}!`);
      setProjectName("");
      setIconUrl("");
      setApiKey("");
      setAuthDomain("");
      setProjectId("");
      setStorageBucket("");
      setMessagingSenderId("");
      setAppId("");
      setMeasurementId("");
      setSecurityRules("");
      setPasteText("");
      setActiveTab("manual");
      setTimeout(() => {
        setSuccessMessage("");
      }, 4000);
    } catch (err: any) {
      console.error("Error saving project:", err);
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Create Project
          </h1>
          <p className="text-zinc-400 text-sm mt-1">
            Configure your project name, Firebase Web SDK credentials, and Database Security Rules.
          </p>
        </div>
      </div>

      {successMessage && (
        <div className="bg-emerald-950/40 border border-emerald-800/60 rounded-md p-4 text-emerald-300 flex items-center gap-3 text-sm">
          <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-zinc-900/60 border border-zinc-800 rounded-md p-8 space-y-8 w-full">
        {/* Project Details */}
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-white border-b border-zinc-800 pb-3">Project Details</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-zinc-300">Project Name</label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g. Bengal Media Kit OS"
                required
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-white placeholder-zinc-600 focus:outline-none focus:border-[#1D4ED8] transition-colors text-sm"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-zinc-300">Project Icon Image URL (Optional)</label>
              <input
                type="url"
                value={iconUrl}
                onChange={(e) => setIconUrl(e.target.value)}
                placeholder="https://example.com/icon.png (Default: Folder icon)"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-white placeholder-zinc-600 focus:outline-none focus:border-[#1D4ED8] transition-colors text-sm"
              />
            </div>
          </div>
        </div>

        {/* Firebase Web SDK Credentials Section */}
        <div className="space-y-6 pt-4 border-t border-zinc-800">
          <h2 className="text-lg font-bold text-white">Firebase Web SDK Credentials</h2>

          {/* Underline Tabs matching Web SDK Page styling */}
          <div className="flex items-center gap-6 border-b border-zinc-800 pb-0 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            <button
              type="button"
              onClick={() => setActiveTab("manual")}
              className={`pb-3 text-sm font-semibold transition-colors cursor-pointer relative whitespace-nowrap ${
                activeTab === "manual"
                  ? "text-blue-500 border-b-2 border-blue-500 -mb-[1px]"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Manual
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("copypaste")}
              className={`pb-3 text-sm font-semibold transition-colors cursor-pointer relative whitespace-nowrap ${
                activeTab === "copypaste"
                  ? "text-blue-500 border-b-2 border-blue-500 -mb-[1px]"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Paste Config
            </button>
          </div>

          {/* Paste Config Editor Box (Hidden when tab is "manual", visible when "copypaste") */}
          <div className={activeTab === "copypaste" ? "block" : "hidden"}>
            <CopyPasteFirebaseConfig
              value={pasteText}
              onChange={setPasteText}
              onParsedConfig={handleParsedConfig}
            />
          </div>

          {/* Manual Input Grid (Hidden when tab is "copypaste", visible when "manual") */}
          <div className={activeTab === "manual" ? "grid grid-cols-1 md:grid-cols-2 gap-6 pt-2" : "hidden"}>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-zinc-300">API Key</label>
              <input
                type="text"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIzaSy..."
                required={activeTab === "manual"}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-white placeholder-zinc-600 focus:outline-none focus:border-[#1D4ED8] transition-colors text-sm font-mono"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-zinc-300">Auth Domain</label>
              <input
                type="text"
                value={authDomain}
                onChange={(e) => setAuthDomain(e.target.value)}
                placeholder="project-id.firebaseapp.com"
                required={activeTab === "manual"}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-white placeholder-zinc-600 focus:outline-none focus:border-[#1D4ED8] transition-colors text-sm font-mono"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-zinc-300">Project ID</label>
              <input
                type="text"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                placeholder="project-id"
                required={activeTab === "manual"}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-white placeholder-zinc-600 focus:outline-none focus:border-[#1D4ED8] transition-colors text-sm font-mono"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-zinc-300">Storage Bucket</label>
              <input
                type="text"
                value={storageBucket}
                onChange={(e) => setStorageBucket(e.target.value)}
                placeholder="project-id.appspot.com"
                required={activeTab === "manual"}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-white placeholder-zinc-600 focus:outline-none focus:border-[#1D4ED8] transition-colors text-sm font-mono"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-zinc-300">Messaging Sender ID</label>
              <input
                type="text"
                value={messagingSenderId}
                onChange={(e) => setMessagingSenderId(e.target.value)}
                placeholder="1234567890"
                required={activeTab === "manual"}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-white placeholder-zinc-600 focus:outline-none focus:border-[#1D4ED8] transition-colors text-sm font-mono"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-zinc-300">App ID</label>
              <input
                type="text"
                value={appId}
                onChange={(e) => setAppId(e.target.value)}
                placeholder="1:123456:web:abcde"
                required={activeTab === "manual"}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-white placeholder-zinc-600 focus:outline-none focus:border-[#1D4ED8] transition-colors text-sm font-mono"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <label className="block text-sm font-medium text-zinc-300">Measurement ID</label>
              <input
                type="text"
                value={measurementId}
                onChange={(e) => setMeasurementId(e.target.value)}
                placeholder="G-XXXXXXXXXX"
                required={activeTab === "manual"}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-white placeholder-zinc-600 focus:outline-none focus:border-[#1D4ED8] transition-colors text-sm font-mono"
              />
            </div>
          </div>
        </div>

        {/* Database Security Rules */}
        <div className="space-y-6 pt-4 border-t border-zinc-800">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-zinc-300">Security Rules</label>
            <CodeViewer
              value={securityRules}
              onChange={setSecurityRules}
              filename="firestore.rules"
              language="Firestore Rules"
              placeholder="// Enter your Firestore security rules here..."
              rows={10}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-4 pt-4 border-t border-zinc-800">
          <button
            type="submit"
            disabled={loading || !isFormValid}
            className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors shadow-sm flex items-center gap-2 ${
              loading || !isFormValid
                ? "bg-[#27272A] text-zinc-500 cursor-not-allowed"
                : "bg-[#1D4ED8] hover:bg-[#1a44c7] text-white cursor-pointer"
            }`}
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Saving...</span>
              </>
            ) : (
              <span>Create Project</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

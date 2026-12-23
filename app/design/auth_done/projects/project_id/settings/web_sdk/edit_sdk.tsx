"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Code, Save, Check } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, collection, query, where, getDocs, setDoc, serverTimestamp } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";

export default function EditSdkScreen() {
  const router = useRouter();
  const { setIsLoading } = useLoading();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "demo_project";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [animateErrorModal, setAnimateErrorModal] = useState(false);

  const [actualDocId, setActualDocId] = useState<string>(rawProjectId);
  const [username, setUsername] = useState<string>("user");
  const [projectData, setProjectData] = useState<any>({
    projectId: rawProjectId,
    apiKey: "",
    authDomain: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: "",
    measurementId: "",
  });
  const [initialProjectData, setInitialProjectData] = useState<any>(null);

  const hasChanges = initialProjectData
    ? (projectData.projectId ?? "") !== (initialProjectData.projectId ?? "") ||
      (projectData.apiKey ?? "") !== (initialProjectData.apiKey ?? "") ||
      (projectData.authDomain ?? "") !== (initialProjectData.authDomain ?? "") ||
      (projectData.storageBucket ?? "") !== (initialProjectData.storageBucket ?? "") ||
      (projectData.messagingSenderId ?? "") !== (initialProjectData.messagingSenderId ?? "") ||
      (projectData.appId ?? "") !== (initialProjectData.appId ?? "") ||
      (projectData.measurementId ?? "") !== (initialProjectData.measurementId ?? "")
    : false;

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
            setActualDocId(projSnap.id);
            const data = projSnap.data();
            setProjectData(data);
            setInitialProjectData(data);
          } else {
            const qProj = query(collection(db, "users", uName, "projects"), where("projectId", "==", rawProjectId));
            const qSnap = await getDocs(qProj);
            if (!qSnap.empty) {
              const realDoc = qSnap.docs[0];
              setActualDocId(realDoc.id);
              const data = realDoc.data();
              setProjectData(data);
              setInitialProjectData(data);
            } else {
              setActualDocId(rawProjectId);
              const defaultData = {
                projectName: rawProjectId.replace(/_/g, " "),
                projectId: rawProjectId,
                apiKey: "AIzaSyDummyKeyFor" + rawProjectId,
                authDomain: `${rawProjectId}.firebaseapp.com`,
                storageBucket: `${rawProjectId}.appspot.com`,
                messagingSenderId: "123456789012",
                appId: "1:123456789012:web:abcdef123456",
                measurementId: "G-XXXXXXXXXX",
              };
              setProjectData(defaultData);
              setInitialProjectData(defaultData);
            }
          }
        } catch (err) {
          console.error("Error fetching SDK config:", err);
        } finally {
          setLoading(false);
        }
      } else {
        router.replace("/features");
      }
    });

    return () => unsubscribe();
  }, [rawProjectId, router]);

  const handleInputChange = (field: string, value: string) => {
    setProjectData((prev: any) => ({ ...prev, [field]: value }));
  };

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
          ...projectData,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setInitialProjectData(projectData);
      setSuccessMessage("Web SDK configuration updated successfully!");
      setTimeout(() => setSuccessMessage(""), 4000);
    } catch (err: any) {
      console.error("Error saving SDK config:", err);
      setErrorMessage(`Failed to save Web SDK settings: ${err?.message || "Please check Firestore permissions."}`);
      setShowErrorModal(true);
      setTimeout(() => setAnimateErrorModal(true), 10);
    } finally {
      setSaving(false);
    }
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
          className="pb-3 text-sm font-semibold text-blue-500 border-b-2 border-blue-500 -mb-[1px] transition-colors cursor-pointer relative whitespace-nowrap"
        >
          Edit SDK
        </Link>
        <Link
          href={`/projects/${rawProjectId}/settings/web-sdk/security-rules`}
          className="pb-3 text-sm font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer relative whitespace-nowrap"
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

      {/* Edit Web SDK Configuration Form */}
      <form onSubmit={handleSave} className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-6 shadow-xl">
        <div className="flex items-center gap-2.5 border-b border-zinc-800 pb-4">
          <Code className="w-5 h-5 text-white" />
          <h3 className="text-base font-bold text-white">Edit SDK Configuration</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
              Project ID
            </label>
            <input
              type="text"
              value={projectData.projectId || rawProjectId}
              onChange={(e) => handleInputChange("projectId", e.target.value)}
              placeholder="project-id"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
              API Key
            </label>
            <input
              type="text"
              value={projectData.apiKey || ""}
              onChange={(e) => handleInputChange("apiKey", e.target.value)}
              placeholder="AIzaSy..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
              Auth Domain
            </label>
            <input
              type="text"
              value={projectData.authDomain || ""}
              onChange={(e) => handleInputChange("authDomain", e.target.value)}
              placeholder="project.firebaseapp.com"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
              Storage Bucket
            </label>
            <input
              type="text"
              value={projectData.storageBucket || ""}
              onChange={(e) => handleInputChange("storageBucket", e.target.value)}
              placeholder="project.appspot.com"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
              Messaging Sender ID
            </label>
            <input
              type="text"
              value={projectData.messagingSenderId || ""}
              onChange={(e) => handleInputChange("messagingSenderId", e.target.value)}
              placeholder="1234567890"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
              App ID
            </label>
            <input
              type="text"
              value={projectData.appId || ""}
              onChange={(e) => handleInputChange("appId", e.target.value)}
              placeholder="1:123:web:abc"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
            />
          </div>

          <div className="space-y-2 md:col-span-2">
            <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
              Measurement ID
            </label>
            <input
              type="text"
              value={projectData.measurementId || ""}
              onChange={(e) => handleInputChange("measurementId", e.target.value)}
              placeholder="G-XXXXXXXXXX"
              required
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-zinc-800 flex justify-end">
          <button
            type="submit"
            disabled={saving || !hasChanges}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors shadow-sm ${
              saving || !hasChanges
                ? "bg-[#27272A] text-zinc-500 cursor-not-allowed"
                : "bg-[#1D4ED8] hover:bg-[#1a44c7] text-white cursor-pointer"
            }`}
          >
            {saving ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className={`w-4 h-4 ${!hasChanges ? "text-zinc-500" : "text-[#E0E0E0] hover:text-[#FFFFFF]"}`} />
                <span>Save</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Error Modal */}
      {showErrorModal && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md transition-opacity duration-300 ease-in-out ${
            animateErrorModal ? "opacity-100" : "opacity-0"
          }`}
        >
          <div
            className={`w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-md p-6 shadow-2xl space-y-6 text-white text-center transform transition-all duration-300 ease-out ${
              animateErrorModal ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-4 scale-95"
            }`}
          >
            <div className="space-y-2">
              <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto text-red-400">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h3 className="text-xl font-bold tracking-tight text-white">Error Saving Settings</h3>
              <p className="text-sm text-zinc-400">
                {errorMessage}
              </p>
            </div>
            <div className="pt-2">
              <button
                onClick={closeErrorModal}
                className="w-full px-4 py-2.5 rounded-md text-sm font-medium bg-[#1D4ED8] hover:bg-[#1a44c7] text-white transition-colors shadow-lg cursor-pointer"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

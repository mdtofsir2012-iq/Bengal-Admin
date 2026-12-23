"use client";

import React, { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Folder, Save, Check, Info } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, collection, query, where, getDocs, setDoc, serverTimestamp, onSnapshot } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";
import { isValidImageUrl, isVideoUrl, formatImageUrl } from "@/lib/Project_Icon";
import ImageProjectIconView from "@/lib/Project_Icon";

export default function ProjectInfoScreen() {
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
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [actualDocId, setActualDocId] = useState<string>(rawProjectId);
  const [username, setUsername] = useState<string>("user");
  const [projectData, setProjectData] = useState<{
    projectName: string;
    iconUrl: string;
    description?: string;
  }>({
    projectName: "",
    iconUrl: "",
    description: "",
  });
  const [initialData, setInitialData] = useState<{
    projectName: string;
    iconUrl: string;
    description?: string;
  } | null>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.max(90, textareaRef.current.scrollHeight)}px`;
    }
  }, [projectData.description]);

  const hasChanges = initialData
    ? (projectData.projectName ?? "") !== (initialData.projectName ?? "") ||
      (projectData.iconUrl ?? "") !== (initialData.iconUrl ?? "") ||
      (projectData.description ?? "") !== (initialData.description ?? "")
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
    let unsubProj: (() => void) | null = null;
    let isMounted = true;

    const initProjectInfoListener = async () => {
      const currentUser = auth.currentUser;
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
        if (isMounted) setUsername(uName);

        let targetDocId = rawProjectId;
        const projRef = doc(db, "users", uName, "projects", rawProjectId);
        const projSnap = await getDoc(projRef);

        if (projSnap.exists()) {
          targetDocId = projSnap.id;
          if (isMounted) setActualDocId(projSnap.id);
        } else {
          const qProj = query(collection(db, "users", uName, "projects"), where("projectId", "==", rawProjectId));
          const qSnap = await getDocs(qProj);
          if (!qSnap.empty) {
            targetDocId = qSnap.docs[0].id;
            if (isMounted) setActualDocId(qSnap.docs[0].id);
          } else {
            if (isMounted) setActualDocId(rawProjectId);
          }
        }

        const actualProjRef = doc(db, "users", uName, "projects", targetDocId);
        unsubProj = onSnapshot(actualProjRef, (docSnap) => {
          if (!isMounted) return;
          if (docSnap.exists()) {
            const data = docSnap.data();
            const fetched = {
              projectName: data.projectName || rawProjectId.replace(/_/g, " "),
              iconUrl: data.iconUrl || data.photoURL || data.icon || "",
              description: data.description || "",
            };
            setInitialData((prevInitial) => {
              const currentHasChanges = prevInitial
                ? projectData.projectName !== prevInitial.projectName ||
                  projectData.iconUrl !== prevInitial.iconUrl ||
                  projectData.description !== prevInitial.description
                : false;

              if (!currentHasChanges) {
                setProjectData(fetched);
              }
              return fetched;
            });
          }
          if (isMounted) setLoading(false);
        }, (err) => {
          console.error("Error watching project info snapshot:", err);
          if (isMounted) setLoading(false);
        });
      } catch (err) {
        console.error("Error setting up project info listener:", err);
        if (isMounted) setLoading(false);
      }
    };

    const unsubscribeAuth = auth.onAuthStateChanged((currentUser) => {
      if (currentUser) {
        initProjectInfoListener();
      } else {
        router.replace("/features");
      }
    });

    return () => {
      isMounted = false;
      unsubscribeAuth();
      if (unsubProj) unsubProj();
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
          projectName: projectData.projectName.trim(),
          iconUrl: projectData.iconUrl.trim(),
          description: projectData.description?.trim() || "",
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setInitialData(projectData);
      setSuccessMessage("Project name & icon updated successfully!");
      setTimeout(() => setSuccessMessage(""), 4000);
    } catch (err: any) {
      console.error("Error updating project info:", err);
      setErrorMessage(`Failed to update project: ${err?.message || "Please check Firestore permissions."}`);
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

        <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-6">
          <div className="w-44 h-5 bg-zinc-800/80 rounded"></div>
          <div className="flex items-center gap-6 pb-6 border-b border-zinc-800/60">
            <div className="w-[150px] h-[150px] bg-zinc-800 rounded-xl shrink-0"></div>
            <div className="space-y-3 flex-1">
              <div className="w-48 h-7 bg-zinc-800 rounded"></div>
              <div className="w-32 h-4 bg-zinc-800/60 rounded"></div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="w-full h-10 bg-zinc-950 border border-zinc-800 rounded-md"></div>
            <div className="w-full h-10 bg-zinc-950 border border-zinc-800 rounded-md"></div>
          </div>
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
          className="pb-3 text-sm font-semibold text-blue-500 border-b-2 border-blue-500 -mb-[1px] transition-colors cursor-pointer relative whitespace-nowrap"
        >
          Project Info
        </Link>
      </div>

      {/* Project Info Form */}
      <form onSubmit={handleSave} className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-6 shadow-xl">
        <div className="flex items-center gap-2.5 border-b border-zinc-800 pb-4">
          <Folder className="w-5 h-5 text-white" />
          <h3 className="text-base font-bold text-white">Project Identity & Branding</h3>
        </div>

        {/* Project Header Summary */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 pb-6 border-b border-zinc-800/60">
          {projectData.iconUrl ? (
            isVideoUrl(projectData.iconUrl) ? (
              <video
                src={projectData.iconUrl}
                autoPlay
                loop
                muted
                playsInline
                onClick={() => setIsViewerOpen(true)}
                title="Click to view full screen"
                className="w-[150px] h-[150px] rounded-xl object-cover shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
              />
            ) : (
              <img
                src={projectData.iconUrl}
                alt={projectData.projectName || rawProjectId}
                onClick={() => setIsViewerOpen(true)}
                title="Click to view full screen"
                referrerPolicy="no-referrer"
                className="w-[150px] h-[150px] object-contain rounded-xl shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
              />
            )
          ) : (
            <div
              onClick={() => setIsViewerOpen(true)}
              title="Click to view full screen"
              className="w-[150px] h-[150px] rounded-xl bg-zinc-800 flex items-center justify-center text-white text-6xl font-black select-none shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
            >
              {(projectData.projectName?.[0] || rawProjectId?.[0] || "P").toUpperCase()}
            </div>
          )}
          <div className="min-w-0 space-y-1">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white truncate">
              {projectData.projectName || rawProjectId}
            </h2>
            <p className="text-sm text-zinc-400 font-mono">
              ID: {rawProjectId}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
              <span>Project Name</span>
            </label>
            <input
              type="text"
              value={projectData.projectName}
              onChange={(e) => setProjectData((prev) => ({ ...prev, projectName: e.target.value }))}
              placeholder="My Awesome Project"
              required
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
              <span>Project Icon</span>
            </label>
            <input
              type="url"
              value={projectData.iconUrl}
              onChange={(e) => setProjectData((prev) => ({ ...prev, iconUrl: e.target.value }))}
              placeholder="https://example.com/logo.png"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors font-mono"
            />
          </div>

          <div className="space-y-2 md:col-span-2">
            <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
              Project Description (Optional)
            </label>
            <textarea
              ref={textareaRef}
              rows={3}
              value={projectData.description || ""}
              onChange={(e) => {
                const val = e.target.value;
                setProjectData((prev) => ({ ...prev, description: val }));
                if (textareaRef.current) {
                  textareaRef.current.style.height = "auto";
                  textareaRef.current.style.height = `${Math.max(90, textareaRef.current.scrollHeight)}px`;
                }
              }}
              placeholder="Brief description of your project..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 transition-all resize-none overflow-hidden min-h-[90px]"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Info className="w-3.5 h-3.5 text-white shrink-0" />
            <span>Changes will reflect immediately in the sidebar and project views.</span>
          </div>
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
                <span>Save Changes</span>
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
              <h3 className="text-xl font-bold tracking-tight text-white">Error Saving Project</h3>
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

      <ImageProjectIconView
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        iconUrl={projectData?.iconUrl}
        projectName={projectData?.projectName || rawProjectId}
        project={projectData}
      />
    </div>
  );
}

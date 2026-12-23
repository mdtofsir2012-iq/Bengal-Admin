"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { RefreshCw, HardDrive, AlertTriangle, CheckCircle, Zap, ArrowRight, ShieldAlert, ShieldOff } from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { getDatabaseStorageMetrics } from "@/lib/storage";
// @ts-ignore
import { doc, getDoc, collection, query, where, getDocs, onSnapshot } from "firebase/firestore";
import { isValidImageUrl, isVideoUrl, formatImageUrl } from "@/lib/Project_Icon";
import ImageProjectIconView from "@/lib/Project_Icon";
import ProjectNotFound from "@/components/dashboard/projects/ProjectNotFound";

export default function ProjectOverviewScreen() {
  const router = useRouter();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "demo_project";

  const [loading, setLoading] = useState(true);
  const [projectNotFound, setProjectNotFound] = useState(false);
  const [username, setUsername] = useState<string>("user");
  const [projectData, setProjectData] = useState<any>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [storageMetrics, setStorageMetrics] = useState({
    usedBytes: 0,
    quotaBytes: 1024 * 1024 * 1024,
    usedFormatted: "12.00 KB",
    quotaFormatted: "1.00 GB",
    percentage: 0.01,
  });

  useEffect(() => {
    let unsubProj: (() => void) | null = null;
    let isMounted = true;

    const initOverviewListener = async () => {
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
        } else {
          const qProj = query(collection(db, "users", uName, "projects"), where("projectId", "==", rawProjectId));
          const qSnap = await getDocs(qProj);
          if (!qSnap.empty) {
            targetDocId = qSnap.docs[0].id;
          } else {
            if (isMounted) {
              setProjectNotFound(true);
              setLoading(false);
            }
            return;
          }
        }

        const actualProjRef = doc(db, "users", uName, "projects", targetDocId);
        unsubProj = onSnapshot(actualProjRef, async (docSnap) => {
          if (!isMounted) return;
          if (docSnap.exists()) {
            const data = docSnap.data();
            setProjectData(data);
            try {
              const metrics = await getDatabaseStorageMetrics(db, uName, rawProjectId);
              if (isMounted) setStorageMetrics(metrics);
            } catch {}
          } else {
            setProjectNotFound(true);
          }
          if (isMounted) setLoading(false);
        }, (err) => {
          console.error("Error watching overview project snapshot:", err);
          if (isMounted) setLoading(false);
        });
      } catch (err) {
        console.error("Error setting up overview project listener:", err);
        if (isMounted) setLoading(false);
      }
    };

    const unsubscribeAuth = auth.onAuthStateChanged((currentUser) => {
      if (currentUser) {
        initOverviewListener();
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

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-zinc-400 space-y-3">
        <RefreshCw className="w-6 h-6 animate-spin text-[#1D4ED8]" />
        <p className="text-sm">Loading Project Overview...</p>
      </div>
    );
  }

  if (projectNotFound) {
    return <ProjectNotFound projectId={rawProjectId} />;
  }

  return (
    <div className="space-y-10">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div className="flex items-center gap-3">
          {projectData?.iconUrl ? (
            isVideoUrl(projectData.iconUrl) ? (
              <video
                src={projectData.iconUrl}
                autoPlay
                loop
                muted
                playsInline
                onClick={() => setIsViewerOpen(true)}
                className="w-14 h-14 rounded-lg object-cover shrink-0 cursor-pointer hover:scale-105 transition-transform"
                title="Click to view full icon"
              />
            ) : (
              <img
                src={projectData.iconUrl}
                alt=""
                onClick={() => setIsViewerOpen(true)}
                referrerPolicy="no-referrer"
                className="w-14 h-14 object-contain shrink-0 cursor-pointer hover:scale-105 transition-transform"
                title="Click to view full icon"
              />
            )
          ) : null}
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {projectData?.projectName || rawProjectId}
              </h1>
              {projectData?.isVerified ? (
                <span className="px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-semibold flex items-center gap-1.5 shrink-0">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Verified SDK
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-semibold flex items-center gap-1.5 shrink-0">
                  <ShieldOff className="w-3.5 h-3.5 text-amber-400" /> SDK Unverified
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400 font-mono mt-0.5">
              ID: {projectData?.projectId || rawProjectId}
            </p>
          </div>
        </div>
      </div>

      {/* Main Content: Verified vs Unverified */}
      {projectData?.isVerified ? (
        /* Database Storage Size Card (Visible only when verified) */
        <div className="w-full bg-zinc-900/60 border border-zinc-800 rounded-lg p-6 space-y-6 shadow-xl">
          <div className="flex items-center gap-3">
            <HardDrive className="h-6 w-6 text-[#FFFFFF] shrink-0" />
            <div>
              <h3 className="text-lg font-bold text-white">Database Storage Size</h3>
              <p className="text-xs text-zinc-400 font-mono">ID: {projectData?.projectId || rawProjectId}</p>
            </div>
          </div>

          <div className="space-y-5 pt-2 border-t border-zinc-800">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-zinc-950/60 border border-zinc-800/80 rounded-md p-4 space-y-1">
                <span className="text-xs text-zinc-400 font-medium">Total Storage Used</span>
                <p className="text-xl font-extrabold font-mono text-white">
                  {storageMetrics.usedFormatted}
                </p>
              </div>
              <div className="bg-zinc-950/60 border border-zinc-800/80 rounded-md p-4 space-y-1">
                <span className="text-xs text-zinc-400 font-medium">
                  Total Quota ({projectData?.plan ? `${projectData.plan.toUpperCase()} Plan` : "Allocated Quota"})
                </span>
                <p className="text-xl font-extrabold font-mono text-white">
                  {storageMetrics.quotaFormatted}
                </p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-400">Storage Usage</span>
                <span className="font-mono text-zinc-300">{storageMetrics.percentage}% of {storageMetrics.quotaFormatted}</span>
              </div>
              <div className="w-full bg-zinc-800 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-[#1D4ED8] h-2.5 rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(storageMetrics.percentage, 1)}%` }}
                ></div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Verification Required Notice Card (Visible when 1st time added or unverified) */
        <div className="w-full bg-zinc-900/60 border border-zinc-800 rounded-lg p-6 sm:p-8 space-y-6 shadow-xl">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">SDK Verification Required</h3>
                </div>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                  Database storage size, usage metrics, and percentage stats are hidden until your Firebase SDK credentials are verified.
                </p>
              </div>
            </div>
            <Link
              href={`/projects/${rawProjectId}/settings/verify-sdk`}
              className="flex items-center gap-2 px-4 py-2.5 rounded-md text-xs sm:text-sm font-semibold bg-[#1D4ED8] hover:bg-[#1a44c7] text-white transition-colors cursor-pointer shrink-0 shadow-sm"
            >
              <Zap className="w-4 h-4 text-white" />
              <span>Verify SDK Now</span>
              <ArrowRight className="w-4 h-4 text-white" />
            </Link>
          </div>

          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-md p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Why is verification required?</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              To prevent unverified or invalid Firebase credentials from generating incorrect storage calculations, you must run <strong className="text-zinc-200">Auto Verification</strong> once. After successful verification, database storage usage and quota metrics will automatically unlock and appear here.
            </p>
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

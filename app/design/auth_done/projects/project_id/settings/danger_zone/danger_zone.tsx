"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, collection, query, where, getDocs, onSnapshot } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";
import ProjectNotFound from "@/components/dashboard/projects/ProjectNotFound";
import DeleteProjectSection from "./delete_project";
import CancelDeleteProjectSection from "./cancel_delete_project";
import PurgeControllersSection from "./purge_controllers";
import ResetRulesSection from "./reset_rules";

export default function DangerZoneScreen() {
  const router = useRouter();
  const { setIsLoading } = useLoading();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "demo_project";

  const [loading, setLoading] = useState(true);
  const [projectNotFound, setProjectNotFound] = useState(false);
  const [initialData, setInitialData] = useState<{
    username: string;
    targetDocId: string;
    isPendingDeletion: boolean;
    scheduledDeleteAt: string | null;
    securityRules: string;
    controllerCount: number;
  }>({
    username: "user",
    targetDocId: rawProjectId,
    isPendingDeletion: false,
    scheduledDeleteAt: null,
    securityRules: "",
    controllerCount: 0,
  });

  useEffect(() => {
    setIsLoading(loading);
  }, [loading, setIsLoading]);

  useEffect(() => {
    let unsubProjDoc: (() => void) | null = null;

    const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
      if (currentUser) {
        try {
          let uName = currentUser.email?.split("@")[0] || "user";
          const qUser = query(collection(db, "users"), where("uid", "==", currentUser.uid));
          const userSnapshot = await getDocs(qUser);
          if (!userSnapshot.empty) {
            const userData = userSnapshot.docs[0].data();
            if (userData.username) uName = userData.username;
          }

          let tDocId = rawProjectId;
          let projData: any = {};
          const projRef = doc(db, "users", uName, "projects", rawProjectId);
          const projSnap = await getDoc(projRef);

          if (projSnap.exists()) {
            tDocId = projSnap.id;
            projData = projSnap.data();
          } else {
            const qProj = query(
              collection(db, "users", uName, "projects"),
              where("projectId", "==", rawProjectId)
            );
            const qSnap = await getDocs(qProj);
            if (!qSnap.empty) {
              tDocId = qSnap.docs[0].id;
              projData = qSnap.docs[0].data();
            } else {
              setProjectNotFound(true);
              setLoading(false);
              return;
            }
          }

          // Real-time listener for project document deletion
          const actualProjRef = doc(db, "users", uName, "projects", tDocId);
          unsubProjDoc = onSnapshot(
            actualProjRef,
            (docSnap) => {
              if (!docSnap.exists()) {
                setProjectNotFound(true);
              }
            },
            (err) => {
              console.error("Error watching project deletion snapshot:", err);
            }
          );

          let cCount = 0;
          try {
            const controllersCollRef = collection(
              db,
              "users",
              uName,
              "projects",
              tDocId,
              "controller"
            );
            const controllersSnap = await getDocs(controllersCollRef);
            cCount = controllersSnap.size;
          } catch (cErr) {
            console.error("Error fetching controllers count for skeleton:", cErr);
          }

          setInitialData({
            username: uName,
            targetDocId: tDocId,
            isPendingDeletion: !!(projData.isPendingDeletion && projData.scheduledDeleteAt),
            scheduledDeleteAt: projData.scheduledDeleteAt || null,
            securityRules: projData.securityRules || "",
            controllerCount: cCount,
          });
        } catch (err) {
          console.error("Error fetching Danger Zone project info:", err);
        } finally {
          setLoading(false);
        }
      } else {
        router.replace("/features");
      }
    });

    return () => {
      unsubscribe();
      if (unsubProjDoc) unsubProjDoc();
    };
  }, [rawProjectId, router]);

  if (loading) {
    return (
      <div className="space-y-8 pb-12 animate-pulse">
        {/* Header Skeleton */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
          <div className="space-y-2">
            <div className="w-36 h-8 bg-zinc-800/80 rounded-md"></div>
            <div className="w-72 h-4 bg-zinc-800/50 rounded-md"></div>
          </div>
        </div>

        {/* Danger Zone Sections Skeleton */}
        <div className="space-y-6">
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="w-44 h-5 bg-zinc-800/80 rounded"></div>
                <div className="w-full sm:w-96 h-4 bg-zinc-800/40 rounded"></div>
              </div>
              <div className="w-32 h-9 bg-zinc-800/80 rounded-md shrink-0"></div>
            </div>
          </div>

          <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="w-40 h-5 bg-zinc-800/80 rounded"></div>
                <div className="w-full sm:w-80 h-4 bg-zinc-800/40 rounded"></div>
              </div>
              <div className="w-36 h-9 bg-zinc-800/80 rounded-md shrink-0"></div>
            </div>
          </div>

          <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="w-48 h-5 bg-zinc-800/80 rounded"></div>
                <div className="w-full sm:w-96 h-4 bg-zinc-800/40 rounded"></div>
              </div>
              <div className="w-24 h-9 bg-zinc-800/80 rounded-md shrink-0"></div>
            </div>
          </div>

          <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="w-36 h-5 bg-zinc-800/80 rounded"></div>
                <div className="w-full sm:w-80 h-4 bg-zinc-800/40 rounded"></div>
              </div>
              <div className="w-32 h-9 bg-zinc-800/80 rounded-md shrink-0"></div>
            </div>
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Danger Zone
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Irreversible and destructive actions for your project. Please proceed with caution.
          </p>
        </div>
      </div>

      {/* Danger Zone Sections */}
      <div className="space-y-6">
        <CancelDeleteProjectSection
          initialUsername={initialData.username}
          initialTargetDocId={initialData.targetDocId}
          initialIsPendingDeletion={initialData.isPendingDeletion}
          initialScheduledDeleteAt={initialData.scheduledDeleteAt}
        />
        <PurgeControllersSection
          initialUsername={initialData.username}
          initialTargetDocId={initialData.targetDocId}
          initialControllerCount={initialData.controllerCount}
        />
        <ResetRulesSection
          initialUsername={initialData.username}
          initialTargetDocId={initialData.targetDocId}
          initialSecurityRules={initialData.securityRules}
        />
        <DeleteProjectSection
          initialUsername={initialData.username}
          initialTargetDocId={initialData.targetDocId}
          initialIsPendingDeletion={initialData.isPendingDeletion}
          initialScheduledDeleteAt={initialData.scheduledDeleteAt}
        />
      </div>
    </div>
  );
}

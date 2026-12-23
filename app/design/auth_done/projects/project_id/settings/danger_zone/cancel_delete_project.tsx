"use client";

import React, { useState, useEffect } from "react";
import { RotateCcw, X } from "lucide-react";
import { useParams } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import {
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  collection,
  query,
  where,
  getDocs,
  deleteField,
} from "firebase/firestore";

interface CancelDeleteProjectSectionProps {
  initialUsername?: string;
  initialTargetDocId?: string;
  initialIsPendingDeletion?: boolean;
  initialScheduledDeleteAt?: string | null;
}

export default function CancelDeleteProjectSection({
  initialUsername = "user",
  initialTargetDocId = "",
  initialIsPendingDeletion = false,
  initialScheduledDeleteAt = null,
}: CancelDeleteProjectSectionProps) {
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "";

  const [username, setUsername] = useState<string>(initialUsername);
  const [targetDocId, setTargetDocId] = useState<string>(initialTargetDocId || rawProjectId);
  const [isPendingDeletion, setIsPendingDeletion] = useState(initialIsPendingDeletion);
  const [scheduledDeleteAt, setScheduledDeleteAt] = useState<string | null>(initialScheduledDeleteAt);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [isCanceling, setIsCanceling] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!rawProjectId) return;

    let unsubProjDoc: (() => void) | null = null;

    const setupListener = async (currentUser: any) => {
      if (!currentUser) return;

      try {
        let uName = currentUser.email?.split("@")[0] || "user";
        const q = query(collection(db, "users"), where("uid", "==", currentUser.uid));
        const userSnap = await getDocs(q);
        if (!userSnap.empty) {
          const userData = userSnap.docs[0].data();
          if (userData.username) uName = userData.username;
        }
        setUsername(uName);

        let tDocId = rawProjectId;
        const projectRef = doc(db, "users", uName, "projects", rawProjectId);
        const snap = await getDoc(projectRef);
        if (!snap.exists()) {
          const qProj = query(
            collection(db, "users", uName, "projects"),
            where("projectId", "==", rawProjectId)
          );
          const qSnap = await getDocs(qProj);
          if (!qSnap.empty) {
            tDocId = qSnap.docs[0].id;
          }
        }
        setTargetDocId(tDocId);

        const actualProjRef = doc(db, "users", uName, "projects", tDocId);

        if (unsubProjDoc) unsubProjDoc();

        unsubProjDoc = onSnapshot(
          actualProjRef,
          (projSnap) => {
            if (projSnap.exists()) {
              const data = projSnap.data();
              if (data.isPendingDeletion && data.scheduledDeleteAt) {
                setIsPendingDeletion(true);
                setScheduledDeleteAt(data.scheduledDeleteAt || null);
              } else {
                if (!isCanceling) {
                  setIsPendingDeletion(false);
                  setScheduledDeleteAt(null);
                }
              }
            }
          },
          (err) => {
            console.error("Error listening to pending deletion status:", err);
          }
        );
      } catch (err) {
        console.error("Error setting up project snapshot listener for cancel:", err);
      }
    };

    if (auth.currentUser) {
      setupListener(auth.currentUser);
    }

    const unsubscribeAuth = auth.onAuthStateChanged((currentUser) => {
      if (currentUser) {
        setupListener(currentUser);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubProjDoc) unsubProjDoc();
    };
  }, [rawProjectId, isCanceling]);

  const openModal = () => {
    if (isCanceling) return;
    setIsModalOpen(true);
    setErrorMsg("");
    setTimeout(() => setAnimateIn(true), 20);
  };

  const closeModal = () => {
    if (isCanceling) return;
    setAnimateIn(false);
    setTimeout(() => {
      setIsModalOpen(false);
      setErrorMsg("");
    }, 250);
  };

  const handleCancelDeletion = async () => {
    setIsCanceling(true);
    setErrorMsg("");

    try {
      const uName = username || auth.currentUser?.email?.split("@")[0] || "user";
      const tDoc = targetDocId || rawProjectId;

      const projectRef = doc(db, "users", uName, "projects", tDoc);
      await setDoc(
        projectRef,
        {
          isPendingDeletion: deleteField(),
          scheduledDeleteAt: deleteField(),
          deletionRequestedAt: deleteField(),
          retentionDays: deleteField(),
        },
        { merge: true }
      );

      // Keep button in loading state ("Canceling...") so user sees clear feedback
      await new Promise((res) => setTimeout(res, 800));

      setAnimateIn(false);
      setTimeout(() => {
        setIsModalOpen(false);
        setIsCanceling(false);
        setIsPendingDeletion(false);
        setScheduledDeleteAt(null);
      }, 250);
    } catch (err: any) {
      console.error("Failed to cancel deletion:", err);
      setErrorMsg(err?.message || "Failed to cancel deletion.");
      setIsCanceling(false);
    }
  };

  const formatScheduledDate = (isoStr: string | null) => {
    if (!isoStr) return "";
    try {
      const date = new Date(isoStr);
      return date.toLocaleDateString(undefined, {
        weekday: "short",
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return String(isoStr);
    }
  };

  if (!isPendingDeletion && !isCanceling) return null;

  return (
    <div className="space-y-4">
      {/* Cancel Delete Project Card */}
      <div className="bg-zinc-900/60 border border-zinc-800 hover:border-zinc-700 rounded-md p-6 space-y-4 shadow-xl transition-colors">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-white">Cancel Project Deletion</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              This project (<span className="font-mono text-blue-400 font-semibold">{rawProjectId}</span>) is scheduled for deletion on{" "}
              <span className="font-mono text-blue-400 font-semibold">
                {formatScheduledDate(scheduledDeleteAt)}
              </span>.
            </p>
          </div>

          <button
            type="button"
            onClick={openModal}
            disabled={isCanceling}
            className="px-4 py-2 rounded-md text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-white border border-zinc-700 transition-all shrink-0 flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-4 h-4 text-zinc-400" />
            <span>Cancel Deletion</span>
          </button>
        </div>
      </div>

      {/* Confirmation Modal */}
      {isModalOpen && (
        <div
          className={`fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md transition-opacity duration-300 ease-in-out pointer-events-auto ${
            animateIn ? "opacity-100" : "opacity-0"
          }`}
          onClick={() => {
            if (!isCanceling) closeModal();
          }}
        >
          <div
            className={`relative w-[92%] max-w-md sm:max-w-2xl md:max-w-3xl bg-zinc-900 border border-zinc-700/80 rounded-xl p-5 sm:p-6 shadow-2xl shadow-black/95 flex flex-col justify-between text-white transform transition-transform duration-300 ease-out max-h-[85vh] overflow-y-auto ${
              animateIn ? "scale-100 translate-y-0" : "scale-95 translate-y-4"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                if (!isCanceling) closeModal();
              }}
              disabled={isCanceling}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white transition-colors p-1 rounded-md hover:bg-zinc-800 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:pointer-events-none"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex flex-col text-left space-y-4 pt-1">
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-white">
                  Cancel project deletion for <span className="font-mono text-blue-400">{rawProjectId}</span>?
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Canceling deletion will instantly restore your project to normal status. Once canceled, you will regain full access to:
                </p>
              </div>

              {/* Clapping Sticker GIF */}
              <div className="flex justify-center select-none pointer-events-none py-1">
                <img
                  src="/images/clapping.gif"
                  alt="Clapping Sticker"
                  className="w-20 h-20 sm:w-24 sm:h-24 object-contain drop-shadow-md select-none pointer-events-none"
                  draggable={false}
                />
              </div>

              <div className="bg-zinc-950/90 border border-zinc-800 rounded-lg p-4 space-y-2 text-xs text-zinc-300">
                <ul className="space-y-2.5 list-disc list-inside text-zinc-300 text-xs leading-relaxed">
                  <li>
                    Full access to your project's <strong className="text-white font-semibold">dashboard, settings, and project info</strong> will be restored.
                  </li>
                  <li>
                    All registered <strong className="text-white font-semibold">controllers, devices, and products</strong> will remain active and controllable.
                  </li>
                  <li>
                    Web SDK configurations, credentials, and <strong className="text-white font-semibold">security rules will continue serving requests</strong> without interruption.
                  </li>
                  <li>
                    The automatic project purge timer scheduled for <span className="font-mono text-blue-400 font-semibold">{formatScheduledDate(scheduledDeleteAt)}</span> will be <strong className="text-blue-400 font-semibold">permanently canceled</strong>.
                  </li>
                </ul>
              </div>

              {errorMsg && (
                <p className="text-xs text-red-400 bg-red-400/10 py-1.5 px-3 rounded-md w-full text-left font-medium">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center gap-3 w-full pt-4">
                <button
                  type="button"
                  onClick={() => {
                    if (!isCanceling) closeModal();
                  }}
                  disabled={isCanceling}
                  className="flex-1 py-2.5 rounded-md text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:pointer-events-none"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleCancelDeletion}
                  disabled={isCanceling}
                  className="flex-1 py-2.5 rounded-md text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer shadow-blue-900/20 disabled:opacity-60 disabled:cursor-not-allowed disabled:pointer-events-none"
                >
                  {isCanceling ? (
                    <>
                      <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Canceling...</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Cancel Deletion</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

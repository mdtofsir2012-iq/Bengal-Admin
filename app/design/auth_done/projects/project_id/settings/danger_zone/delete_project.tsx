"use client";

import React, { useState, useEffect, useRef } from "react";
import { Trash2, X, Clock, ChevronDown, Check } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  collection,
  query,
  where,
  getDocs,
  deleteDoc,
} from "firebase/firestore";

function CustomRetentionSelect({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (val: number) => void;
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const options = [
    { label: "7 Days", value: 7 },
    { label: "14 Days", value: 14 },
    { label: "30 Days", value: 30 },
    { label: "45 Days", value: 45 },
    { label: "60 Days", value: 60 },
  ];

  const selectedOption = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white text-xs text-left flex items-center justify-between focus:outline-none focus:border-red-500 transition-colors disabled:opacity-50 cursor-pointer font-medium"
      >
        <span>{selectedOption.label}</span>
        <ChevronDown
          className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-white" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1.5 z-[999999] bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl p-1.5 space-y-0.5 text-xs flex flex-col transition-all duration-200 ease-out transform origin-top animate-in fade-in zoom-in-95">
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-md transition-colors cursor-pointer font-medium flex items-center justify-between ${
                  isSelected
                    ? "bg-red-600 text-white font-bold shadow-sm"
                    : "text-zinc-300 hover:bg-zinc-800 hover:text-white"
                }`}
              >
                <span>{opt.label}</span>
                {isSelected && <Check className="w-3.5 h-3.5 text-white shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface DeleteProjectSectionProps {
  initialUsername?: string;
  initialTargetDocId?: string;
  initialIsPendingDeletion?: boolean;
  initialScheduledDeleteAt?: string | null;
}

export default function DeleteProjectSection({
  initialUsername = "user",
  initialTargetDocId = "",
  initialIsPendingDeletion = false,
  initialScheduledDeleteAt = null,
}: DeleteProjectSectionProps) {
  const router = useRouter();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "";

  const [username, setUsername] = useState<string>(initialUsername);
  const [targetDocId, setTargetDocId] = useState<string>(initialTargetDocId || rawProjectId);
  const [isPendingDeletion, setIsPendingDeletion] = useState(initialIsPendingDeletion);
  const [scheduledDeleteAt, setScheduledDeleteAt] = useState<string | null>(initialScheduledDeleteAt);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [retentionDays, setRetentionDays] = useState<number>(7);
  const [isDeleting, setIsDeleting] = useState(false);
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
          async (projSnap) => {
            if (projSnap.exists()) {
              const data = projSnap.data();

              if (data.isPendingDeletion && data.scheduledDeleteAt) {
                const scheduledTime = new Date(data.scheduledDeleteAt).getTime();
                const now = Date.now();

                if (now >= scheduledTime) {
                  try {
                    const controllerCollRef = collection(db, "users", uName, "projects", tDocId, "controller");
                    const cSnap = await getDocs(controllerCollRef);
                    await Promise.all(cSnap.docs.map((d) => deleteDoc(d.ref)));
                    await deleteDoc(actualProjRef);
                    return;
                  } catch (err) {
                    console.error("Auto purge error:", err);
                  }
                }

                setIsPendingDeletion(true);
                setScheduledDeleteAt(data.scheduledDeleteAt || null);
              } else {
                setIsPendingDeletion(false);
                setScheduledDeleteAt(null);
              }
            }
          },
          (err) => {
            console.error("Error watching delete project status:", err);
          }
        );
      } catch (err) {
        console.error("Error setting up delete project listener:", err);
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
  }, [rawProjectId, router]);

  const openModal = () => {
    if (isPendingDeletion || isDeleting) return;
    setIsModalOpen(true);
    setConfirmText("");
    setErrorMsg("");
    setRetentionDays(7);
    setTimeout(() => setAnimateIn(true), 20);
  };

  const closeModal = () => {
    if (isDeleting) return;
    setAnimateIn(false);
    setTimeout(() => {
      setIsModalOpen(false);
      setErrorMsg("");
      setConfirmText("");
    }, 250);
  };

  const isMatch = confirmText.trim() === rawProjectId.trim();

  const handleScheduleDeletion = async () => {
    if (!isMatch) {
      setErrorMsg(`Please type "${rawProjectId}" to confirm.`);
      return;
    }

    setIsDeleting(true);
    setErrorMsg("");

    try {
      const uName = username || auth.currentUser?.email?.split("@")[0] || "user";
      const tDoc = targetDocId || rawProjectId;

      const scheduledDate = getTargetDhakaMidnightDate(retentionDays);
      const projectRef = doc(db, "users", uName, "projects", tDoc);

      await setDoc(
        projectRef,
        {
          isPendingDeletion: true,
          scheduledDeleteAt: scheduledDate.toISOString(),
          retentionDays: retentionDays,
          deletionRequestedAt: new Date().toISOString(),
        },
        { merge: true }
      );

      // Allow user to clearly see loading feedback on button before closing modal
      await new Promise((res) => setTimeout(res, 600));

      setIsDeleting(false);
      setAnimateIn(false);
      setTimeout(() => {
        setIsModalOpen(false);
        setErrorMsg("");
        setConfirmText("");
      }, 250);
    } catch (err: any) {
      console.error("Error scheduling deletion:", err);
      setIsDeleting(false);
      setErrorMsg(err?.message || "Failed to schedule project deletion.");
    }
  };

  /**
   * Calculates Date object corresponding to 12:00 AM Midnight
   * in Bangladesh Standard Time (Asia/Dhaka, UTC+6) on the target day.
   */
  const getTargetDhakaMidnightDate = (days: number) => {
    const now = new Date();
    const target = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

    try {
      const dhakaFormatter = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Dhaka",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
      const dhakaDateStr = dhakaFormatter.format(target);
      return new Date(`${dhakaDateStr}T00:00:00+06:00`);
    } catch {
      target.setHours(0, 0, 0, 0);
      return target;
    }
  };

  const formatScheduledDate = (isoStr: string | Date | null) => {
    if (!isoStr) return "";
    try {
      const date = typeof isoStr === "string" ? new Date(isoStr) : isoStr;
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

  return (
    <div className="space-y-4">
      {/* Delete Project Card */}
      <div className="bg-zinc-900/60 border border-zinc-800 hover:border-red-900/40 rounded-md p-6 space-y-4 shadow-xl transition-colors">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-white">Delete Project</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              {isPendingDeletion ? (
                <>
                  Project deletion is scheduled for{" "}
                  <span className="font-mono text-red-400 font-semibold">
                    {formatScheduledDate(scheduledDeleteAt)}
                  </span>
                  .
                </>
              ) : (
                <>
                  Schedule permanent deletion for{" "}
                  <span className="font-mono text-red-400 font-semibold">{rawProjectId}</span>, its credentials, security rules, and all associated controllers.
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!isPendingDeletion && !isDeleting) openModal();
            }}
            disabled={isPendingDeletion || isDeleting}
            className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors shrink-0 flex items-center gap-2 border ${
              isPendingDeletion
                ? "bg-zinc-800 text-zinc-400 border-zinc-700 cursor-not-allowed pointer-events-none opacity-60 select-none"
                : "bg-red-600 hover:bg-red-700 text-white border-transparent cursor-pointer shadow-sm"
            }`}
          >
            {isPendingDeletion ? (
              <>
                <Clock className="w-4 h-4 animate-spin text-red-400" />
                <span>Pending</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4 text-current" />
                <span>Delete Project</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Delete Project Confirmation Modal */}
      {isModalOpen && (
        <div
          className={`fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md transition-opacity duration-300 ease-in-out pointer-events-auto ${
            animateIn ? "opacity-100" : "opacity-0"
          }`}
          onClick={() => {
            if (!isDeleting) closeModal();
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
                if (!isDeleting) closeModal();
              }}
              disabled={isDeleting}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white transition-colors p-1 rounded-md hover:bg-zinc-800 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:pointer-events-none"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex flex-col text-left space-y-4 pt-1">
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-white">
                  Delete project <span className="font-mono text-red-400">{rawProjectId}</span>?
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  This action <strong className="text-red-400 font-semibold">is permanent and cannot be undone</strong> once the selected grace period expires. Deleting this project will result in:
                </p>
              </div>

              <div className="bg-red-950/20 border border-red-900/40 rounded-lg p-3.5 space-y-2 text-xs text-zinc-300">
                <ul className="space-y-2 list-disc list-inside text-zinc-300 text-xs leading-relaxed">
                  <li>
                    This project's settings, controllers, and metadata will be <strong className="text-red-400 font-semibold">permanently deleted from Bengal Admin's database</strong>.
                  </li>
                  <li>
                    All controllers will be removed and <strong className="text-red-400 font-semibold">can no longer be accessed</strong> via this admin panel.
                  </li>
                  <li>
                    Web SDK configurations and credentials will be <strong className="text-red-400 font-semibold">purged from our system</strong>.
                  </li>
                  <li>
                    We will <strong className="text-emerald-400 font-semibold">NEVER delete or alter</strong> any collections, documents, or data inside your personal Firebase database.
                  </li>
                  <li>
                    If you agree to these terms, you may proceed with deletion and <strong className="text-zinc-100 font-semibold">re-add this project anytime</strong> in the future.
                  </li>
                </ul>
              </div>

              {/* Custom Retention Delay Select Dropdown */}
              <div className="space-y-1.5 bg-zinc-950/90 border border-zinc-800 rounded-lg p-4">
                <label className="text-xs font-semibold text-zinc-200 block">
                  Scheduled Deletion Delay:
                </label>
                <CustomRetentionSelect
                  value={retentionDays}
                  onChange={(val) => setRetentionDays(val)}
                  disabled={isDeleting}
                />
                <p className="text-[11px] text-zinc-400 pt-0.5">
                  The project will remain active until{" "}
                  <span className="text-white font-semibold font-mono">
                    {formatScheduledDate(getTargetDhakaMidnightDate(retentionDays))}
                  </span>{" "}
                  ({retentionDays} days) before permanent deletion.
                </p>
              </div>

              {/* Confirmation Input Box */}
              <div className="w-full bg-zinc-950/80 border border-zinc-800 rounded-lg p-4 space-y-3 text-left">
                <label className="text-xs font-semibold text-zinc-300 block">
                  To confirm, type <span className="text-red-400 select-all font-mono font-bold">{rawProjectId}</span> in the box below:
                </label>
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => {
                    setConfirmText(e.target.value);
                    setErrorMsg("");
                  }}
                  placeholder={rawProjectId}
                  disabled={isDeleting}
                  className="w-full bg-zinc-900 border border-zinc-700 text-white text-sm rounded-md px-3 py-2 outline-none focus:border-red-500 transition-colors font-mono disabled:opacity-50"
                />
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
                    if (!isDeleting) closeModal();
                  }}
                  disabled={isDeleting}
                  className="flex-1 py-2.5 rounded-md text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:pointer-events-none"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleScheduleDeletion}
                  disabled={isDeleting || !isMatch}
                  className={`flex-1 py-2.5 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-sm ${
                    isDeleting || !isMatch
                      ? "bg-red-900/50 text-red-300/50 cursor-not-allowed pointer-events-none opacity-60"
                      : "bg-red-600 hover:bg-red-700 text-white cursor-pointer shadow-red-900/20"
                  }`}
                >
                  {isDeleting ? (
                    <>
                      <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Project</span>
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

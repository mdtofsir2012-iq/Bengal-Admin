"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Play, Check, Zap, Terminal, AlertCircle, Clock, AlertTriangle, Copy } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, setDoc, collection, query, where, getDocs } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";
import { runAutoVerification } from "@/lib/autoVerifySdk";

export default function VerifySdkScreen() {
  const router = useRouter();
  const { setIsLoading } = useLoading();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "demo_project";

  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [verifyLogs, setVerifyLogs] = useState<string[]>([]);
  const [verifyStatus, setVerifyStatus] = useState<"idle" | "success" | "error">("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [finalDuration, setFinalDuration] = useState<number>(0);
  const [copiedLogs, setCopiedLogs] = useState(false);
  const startTimeRef = React.useRef<number>(0);
  const logsContainerRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logsContainerRef.current) {
      logsContainerRef.current.scrollTop = logsContainerRef.current.scrollHeight;
    }
  }, [verifyLogs]);

  const handleCopyLogs = () => {
    if (verifyLogs.length === 0) return;
    const fullText = verifyLogs.join("\n");
    navigator.clipboard.writeText(fullText);
    setCopiedLogs(true);
    setTimeout(() => setCopiedLogs(false), 2000);
  };

  const [showWarnModal, setShowWarnModal] = useState(false);
  const [animateWarnModal, setAnimateWarnModal] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    let interval: any = null;
    if (running) {
      startTimeRef.current = Date.now();
      setElapsedSeconds(0);
      setFinalDuration(0);
      interval = setInterval(() => {
        const secs = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setElapsedSeconds(secs);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [running]);

  // Browser reload button, tab close & window close protection
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (running) {
        e.preventDefault();
        e.returnValue = "";
        return "";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [running]);

  // Intercept Keyboard Reload (F5, Ctrl+R, Cmd+R) during verification
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (running) {
        if (
          e.key === "F5" ||
          ((e.ctrlKey || e.metaKey) && (e.key === "r" || e.key === "R"))
        ) {
          e.preventDefault();
          e.stopPropagation();
          setPendingHref("RELOAD");
          setShowWarnModal(true);
          setTimeout(() => setAnimateWarnModal(true), 10);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [running]);

  // Intercept all in-app link clicks during verification
  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      if (!running) return;
      const target = e.target as HTMLElement;
      const anchor = target.closest("a");
      if (anchor) {
        const href = anchor.getAttribute("href");
        if (href && !href.startsWith("#")) {
          e.preventDefault();
          e.stopPropagation();
          setPendingHref(href);
          setShowWarnModal(true);
          setTimeout(() => setAnimateWarnModal(true), 10);
        }
      }
    };

    window.addEventListener("click", handleGlobalClick, true);
    return () => {
      window.removeEventListener("click", handleGlobalClick, true);
    };
  }, [running]);

  useEffect(() => {
    if (showWarnModal) {
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    }
  }, [showWarnModal]);

  const closeWarnModal = () => {
    setAnimateWarnModal(false);
    setTimeout(() => {
      setShowWarnModal(false);
      setPendingHref(null);
    }, 300);
  };

  const confirmLeave = () => {
    setAnimateWarnModal(false);
    setTimeout(() => {
      setShowWarnModal(false);
      if (pendingHref === "RELOAD") {
        window.location.reload();
      } else if (pendingHref) {
        router.push(pendingHref);
      }
    }, 300);
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const [actualDocId, setActualDocId] = useState<string>(rawProjectId);
  const [username, setUsername] = useState<string>("user");
  const [projectData, setProjectData] = useState<any>({
    projectName: "",
    projectId: rawProjectId,
    apiKey: "",
    authDomain: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: "",
    measurementId: "",
  });

  useEffect(() => {
    setIsLoading(loading);
  }, [loading, setIsLoading]);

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
            setProjectData(projSnap.data());
          } else {
            const qProj = query(collection(db, "users", uName, "projects"), where("projectId", "==", rawProjectId));
            const qSnap = await getDocs(qProj);
            if (!qSnap.empty) {
              const realDoc = qSnap.docs[0];
              setActualDocId(realDoc.id);
              setProjectData(realDoc.data());
            } else {
              setActualDocId(rawProjectId);
              setProjectData({
                projectName: rawProjectId.replace(/_/g, " "),
                projectId: rawProjectId,
                apiKey: "AIzaSyDummyKeyFor" + rawProjectId,
                authDomain: `${rawProjectId}.firebaseapp.com`,
                storageBucket: `${rawProjectId}.appspot.com`,
                messagingSenderId: "123456789012",
                appId: "1:123456789012:web:abcdef123456",
                measurementId: "G-XXXXXXXXXX",
              });
            }
          }
        } catch (err) {
          console.error("Error fetching project data for auto verify:", err);
        } finally {
          setLoading(false);
        }
      } else {
        router.replace("/features");
      }
    });

    return () => unsubscribe();
  }, [rawProjectId, router]);

  const handleRunAutoVerify = async () => {
    setRunning(true);
    setVerifyStatus("idle");
    setVerifyLogs([]);

    const result = await runAutoVerification(
      {
        projectId: projectData.projectId || rawProjectId,
        apiKey: projectData.apiKey,
        authDomain: projectData.authDomain,
        storageBucket: projectData.storageBucket,
        messagingSenderId: projectData.messagingSenderId,
        appId: projectData.appId,
      },
      (logLine: string) => {
        setVerifyLogs((prev) => [...prev, logLine]);
      }
    );

    const totalSecs = Math.max(1, Math.floor((Date.now() - startTimeRef.current) / 1000));
    setFinalDuration(totalSecs);

    if (result.success) {
      setVerifyStatus("success");
      try {
        const uName = username || "user";
        const targetDoc = actualDocId || rawProjectId;
        const projRef = doc(db, "users", uName, "projects", targetDoc);
        await setDoc(projRef, { isVerified: true }, { merge: true });
      } catch (err) {
        console.error("Error updating project isVerified status in Firestore:", err);
      }
    } else {
      setVerifyStatus("error");
    }
    setRunning(false);
  };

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

        {/* Card 1: Auto Verification Runner Skeleton */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-6 shadow-xl">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-5 h-5 rounded bg-zinc-800"></div>
              <div className="w-48 h-5 bg-zinc-800/80 rounded"></div>
            </div>
            <div className="w-16 h-7 bg-zinc-800 rounded-md"></div>
          </div>
          <div className="w-3/4 h-4 bg-zinc-800/40 rounded"></div>
        </div>

        {/* Card 2: Execution Logs Terminal Skeleton */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-5 h-5 rounded bg-zinc-800"></div>
              <div className="w-32 h-5 bg-zinc-800/80 rounded"></div>
            </div>
            <div className="w-16 h-6 bg-zinc-800 rounded-md"></div>
          </div>
          <div className="w-full h-32 bg-zinc-950 border border-zinc-800 rounded-md"></div>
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
              Verify SDK
            </h1>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Automated SDK connection verification for project <span className="text-zinc-200 font-mono">{rawProjectId}</span>.
          </p>
        </div>
      </div>

      {/* Auto Verify Simple Action Card */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-4 sm:p-6 space-y-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Zap className="w-5 h-5 text-white shrink-0" />
            <h3 className="text-base font-bold text-white tracking-tight">Auto Verification Runner</h3>
          </div>
          <button
            onClick={handleRunAutoVerify}
            disabled={running}
            className={`flex items-center justify-center gap-2 px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors shadow-sm cursor-pointer shrink-0 w-full sm:w-auto ${
              running
                ? "bg-[#27272A] text-zinc-500 cursor-not-allowed"
                : "bg-[#1D4ED8] hover:bg-[#1a44c7] text-white"
            }`}
          >
            {running ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Running Auto Verify...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 text-[#E0E0E0] hover:text-[#FFFFFF]" />
                <span>Run</span>
              </>
            )}
          </button>
        </div>

        <p className="text-xs text-zinc-400 leading-relaxed">
          Click the <strong className="text-zinc-200">Run</strong> button above to execute automated background validation tests against your configured Firebase Web SDK credentials.
        </p>

        {verifyStatus === "success" && (
          <div className="p-4 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm font-medium flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>Auto verification completed in {formatTime(finalDuration)} with 0 errors!</span>
          </div>
        )}

        {verifyStatus === "error" && (
          <div className="p-4 rounded-md bg-red-500/10 border border-red-500/30 text-red-400 text-sm font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Auto verification encountered errors after {formatTime(finalDuration)}. Please check SDK credentials.</span>
          </div>
        )}
      </div>

      {/* Terminal Output */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-4 sm:p-6 space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Terminal className="w-5 h-5 text-white shrink-0" />
            <h3 className="text-base font-bold text-white tracking-tight">Execution Logs</h3>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {verifyLogs.length > 0 && (
              <button
                type="button"
                onClick={handleCopyLogs}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#27272A] hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer shadow-sm shrink-0"
                title="Copy execution logs"
              >
                {copiedLogs ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400 font-semibold">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#E0E0E0] hover:text-white" />
                    <span>Copy Logs</span>
                  </>
                )}
              </button>
            )}
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-mono font-medium shrink-0 ${
              running
                ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                : verifyStatus === "success"
                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                : verifyStatus === "error"
                ? "bg-red-500/10 text-red-400 border border-red-500/30"
                : finalDuration > 0 && verifyStatus !== "error"
                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                : "bg-zinc-800 text-zinc-400 border border-zinc-700"
            }`}>
            {running ? (
              <>
                <Clock className="w-3.5 h-3.5 animate-spin text-amber-400" />
                <span>Running ({formatTime(elapsedSeconds)})</span>
              </>
            ) : verifyStatus === "success" ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Passed ({formatTime(finalDuration)})</span>
              </>
            ) : verifyStatus === "error" ? (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                <span>Failed ({formatTime(finalDuration)})</span>
              </>
            ) : finalDuration > 0 ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Passed ({formatTime(finalDuration)})</span>
              </>
            ) : (
              <span>Idle</span>
            )}
          </span>
        </div>
      </div>
      <div
        ref={logsContainerRef}
        className="bg-black border border-zinc-800 rounded-md p-3.5 sm:p-4 font-mono text-xs text-zinc-300 space-y-1.5 min-h-[120px] max-h-[400px] overflow-y-auto overflow-x-auto break-words whitespace-pre-wrap transition-all duration-300"
      >
          {verifyLogs.length === 0 ? (
            <p className="text-zinc-600 italic">Click "Run" above to start auto verification...</p>
          ) : (
            verifyLogs.map((log, idx) => {
              let colorClass = "text-zinc-300";
              if (log.includes("[SUCCESS]") || log.includes("[COMPLETE]")) {
                colorClass = "text-emerald-400 font-semibold";
              } else if (log.includes("[ERROR]") || log.includes("[HALTED]")) {
                colorClass = "text-red-400 font-semibold";
              } else if (log.includes("[INFO] Step") || log.includes("[INFO] Task") || log.includes("[INFO] Starting")) {
                colorClass = "text-amber-400 font-medium";
              }
              return (
                <div key={idx} className={colorClass}>
                  {log}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Custom Navigation / Reload Warning Modal */}
      {showWarnModal && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md transition-opacity duration-300 ease-in-out ${
            animateWarnModal ? "opacity-100" : "opacity-0"
          }`}
        >
          <div
            className={`w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-md p-6 shadow-2xl space-y-6 text-white text-center transform transition-all duration-300 ease-out ${
              animateWarnModal ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-4 scale-95"
            }`}
          >
            <div className="space-y-2">
              <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto text-amber-400">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold tracking-tight text-white">Verification In Progress</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Auto verification is currently running. Reloading or leaving the page will interrupt the verification process. Are you sure you want to leave?
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={closeWarnModal}
                className="flex-1 px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium bg-[#27272A] hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer"
              >
                Stay on Page
              </button>
              <button
                onClick={confirmLeave}
                className="flex-1 px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
              >
                Leave Page
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

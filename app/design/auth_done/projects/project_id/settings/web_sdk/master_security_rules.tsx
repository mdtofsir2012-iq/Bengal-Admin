"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Copy, Check, ShieldCheck } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, collection, query, where, getDocs, onSnapshot } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";
import CodeViewer from "@/components/dashboard/code";

export default function MasterSecurityRulesScreen() {
  const router = useRouter();
  const { setIsLoading } = useLoading();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "demo_project";

  const [loading, setLoading] = useState(true);
  const [copiedMaster, setCopiedMaster] = useState(false);

  const [actualDocId, setActualDocId] = useState<string>(rawProjectId);
  const [username, setUsername] = useState<string>("user");
  const [userRules, setUserRules] = useState<string>("");
  const [controllers, setControllers] = useState<any[]>([]);

  useEffect(() => {
    setIsLoading(loading);
  }, [loading, setIsLoading]);

  useEffect(() => {
    let unsubProjDoc: (() => void) | null = null;
    let unsubControllers: (() => void) | null = null;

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

        const projRef = doc(db, "users", uName, "projects", rawProjectId);
        const projSnap = await getDoc(projRef);

        const defaultRules = "match /{document=**} {\n      allow read, write: if request.auth != null;\n    }";

        let targetDocId = rawProjectId;
        if (projSnap.exists()) {
          targetDocId = projSnap.id;
        } else {
          const qProj = query(collection(db, "users", uName, "projects"), where("projectId", "==", rawProjectId));
          const qSnap = await getDocs(qProj);
          if (!qSnap.empty) {
            targetDocId = qSnap.docs[0].id;
          }
        }
        setActualDocId(targetDocId);

        const actualProjRef = doc(db, "users", uName, "projects", targetDocId);

        if (unsubProjDoc) unsubProjDoc();
        unsubProjDoc = onSnapshot(actualProjRef, (pSnap) => {
          if (pSnap.exists()) {
            const data = pSnap.data();
            setUserRules(data.securityRules || defaultRules);
          } else {
            setUserRules(defaultRules);
          }
          setLoading(false);
        });

        // Fetch controllers with real-time onSnapshot
        const controllerCollRef = collection(db, "users", uName, "projects", targetDocId, "controller");
        if (unsubControllers) unsubControllers();
        unsubControllers = onSnapshot(controllerCollRef, (cSnap) => {
          const ctrlList = cSnap.docs.map((d) => d.data());
          setControllers(ctrlList);
        });
      } catch (err) {
        console.error("Error fetching Master Security Rules data:", err);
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
      if (unsubProjDoc) unsubProjDoc();
      if (unsubControllers) unsubControllers();
    };
  }, [rawProjectId, router]);

  // Robust brace-depth parser to extract exact inner contents of user rules wrapper
  const sanitizedUserRules = useMemo(() => {
    if (!userRules) {
      return "    match /{document=**} {\n      allow read, write: if request.auth != null;\n    }";
    }

    let cleaned = userRules.trim();
    cleaned = cleaned.replace(/rules_version\s*=\s*['"][0-9.]+['"];?/gi, "").trim();

    const serviceIdx = cleaned.indexOf("service cloud.firestore");
    if (serviceIdx !== -1) {
      const firstBraceIdx = cleaned.indexOf("{", serviceIdx);
      if (firstBraceIdx !== -1) {
        let depth = 1;
        let startInner = firstBraceIdx + 1;
        let endInner = -1;

        for (let i = startInner; i < cleaned.length; i++) {
          if (cleaned[i] === "{") depth++;
          else if (cleaned[i] === "}") depth--;

          if (depth === 0) {
            endInner = i;
            break;
          }
        }

        if (endInner !== -1) {
          cleaned = cleaned.substring(startInner, endInner).trim();
        }
      }
    }

    if (!cleaned) {
      return "    match /{document=**} {\n      allow read, write: if request.auth != null;\n    }";
    }

    return cleaned
      .split("\n")
      .map((line) => "    " + line)
      .join("\n");
  }, [userRules]);

  // Check if user rules already grant full open read/write access (match /{document=**} { allow read, write: if true; })
  const isUserRulesFullOpen = useMemo(() => {
    if (!userRules) return false;
    const normalized = userRules.replace(/\s+/g, " ");
    return (
      normalized.includes("match /{document=**} { allow read, write: if true;") ||
      normalized.includes("match /{document=**}{allow read, write: if true;") ||
      normalized.includes("match/{document=**}{allow read, write: if true;")
    );
  }, [userRules]);

  // Generate Admin Controller Rules dynamically based on controllers list (skipped if full open access)
  const adminControllerRules = useMemo(() => {
    if (isUserRulesFullOpen) {
      return "    // (Skipped: User rules already grant full open read/write access to all documents)";
    }

    let rulesOutput = `    // Default Admin Controller Access Rules\n    match /users/{document=**} {\n      allow read, write: if true;\n    }\n\n`;

    controllers.forEach((ctrl) => {
      const path = (ctrl.path || ctrl.name || "").trim().replace(/^\/+/, "");
      const name = ctrl.name || "Controller";
      if (path) {
        rulesOutput += `    // Admin Controller Rule for: ${name}\n`;
        rulesOutput += `    match /${path}/{document=**} {\n`;
        rulesOutput += `      allow read, write: if true;\n`;
        rulesOutput += `    }\n\n`;
      }
    });

    return rulesOutput.trimEnd();
  }, [controllers, isUserRulesFullOpen]);

  // Construct Master Security Rules
  const masterRules = useMemo(() => {
    return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // User Configured Security Rules
${sanitizedUserRules}

    // Dynamic Admin Controller Security Rules (Generated by Bengal Admin)
${adminControllerRules}

  }
}`;
  }, [sanitizedUserRules, adminControllerRules]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMaster(true);
    setTimeout(() => setCopiedMaster(false), 2000);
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
          <div className="w-full h-64 bg-zinc-950 border border-zinc-800 rounded-md"></div>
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
          className="pb-3 text-sm font-semibold text-blue-500 border-b-2 border-blue-500 -mb-[1px] transition-colors cursor-pointer relative whitespace-nowrap"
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

      {/* Master Security Rules Editor / Viewer Card */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-white" />
            <h3 className="text-base font-bold text-white">Master Firestore Security Rules</h3>
          </div>
        </div>

        <p className="text-xs text-zinc-400 leading-relaxed">
          This consolidated rule set combines your custom security rules with dynamically generated Add Controller rules. Copy and deploy this file directly to Firebase Security Rules.
        </p>

        <CodeViewer
          value={masterRules}
          readOnly
          filename="master_firestore.rules"
          language="Firestore Rules"
          rows={16}
        />
      </div>
    </div>
  );
}

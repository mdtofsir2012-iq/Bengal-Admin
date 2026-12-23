"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Copy, Check, Terminal } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";
import CodeViewer from "@/components/dashboard/code";

export default function WebSdkScreen() {
  const router = useRouter();
  const { setIsLoading } = useLoading();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "demo_project";

  const [loading, setLoading] = useState(true);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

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
            setProjectData(projSnap.data());
          } else {
            const qProj = query(collection(db, "users", uName, "projects"), where("projectId", "==", rawProjectId));
            const qSnap = await getDocs(qProj);
            if (!qSnap.empty) {
              setProjectData(qSnap.docs[0].data());
            } else {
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
          console.error("Error fetching Web SDK config:", err);
        } finally {
          setLoading(false);
        }
      } else {
        router.replace("/features");
      }
    });

    return () => unsubscribe();
  }, [rawProjectId, router]);

  const webSdkSnippet = `// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "${projectData.apiKey || "YOUR_API_KEY"}",
  authDomain: "${projectData.authDomain || "YOUR_AUTH_DOMAIN"}",
  projectId: "${projectData.projectId || rawProjectId}",
  storageBucket: "${projectData.storageBucket || "YOUR_STORAGE_BUCKET"}",
  messagingSenderId: "${projectData.messagingSenderId || "YOUR_MESSAGING_SENDER_ID"}",
  appId: "${projectData.appId || "YOUR_APP_ID"}"${projectData.measurementId ? `,\n  measurementId: "${projectData.measurementId}"` : ""}
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);`;

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 2000);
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
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-5 h-5 rounded bg-zinc-800"></div>
              <div className="w-44 h-5 bg-zinc-800/80 rounded"></div>
            </div>
            <div className="w-24 h-7 bg-zinc-800 rounded-md"></div>
          </div>
          <div className="w-full h-4 bg-zinc-800/40 rounded"></div>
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

      {/* Header Navigation Tabs */}
      <div className="flex items-center gap-8 border-b border-zinc-800 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <Link
          href={`/projects/${rawProjectId}/settings/web-sdk`}
          className="pb-3 text-sm font-semibold text-blue-500 border-b-2 border-blue-500 -mb-[1px] transition-colors cursor-pointer relative whitespace-nowrap"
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
          className="pb-3 text-sm font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer relative whitespace-nowrap"
        >
          Project Info
        </Link>
      </div>

      {/* Web SDK Integration Code Snippet Card */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Terminal className="w-5 h-5 text-white" />
            <h3 className="text-base font-bold text-white">Firebase Web SDK</h3>
          </div>
        </div>
        <p className="text-xs text-zinc-400">
          Copy this initialization code and paste it into your web application entry point or configuration file.
        </p>
        <CodeViewer
          value={webSdkSnippet}
          readOnly
          filename="firebase-config.js"
          language="JavaScript"
          rows={14}
        />
      </div>
    </div>
  );
}

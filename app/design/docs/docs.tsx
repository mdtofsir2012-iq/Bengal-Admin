"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { FileText, BookOpen, Terminal, Code } from "lucide-react";

export default function DocsScreen() {
  const router = useRouter();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        router.replace("/dashboard");
      }
    });
    return () => unsubscribe();
  }, [router]);

  return (
    <div className="space-y-12">
      {/* Header */}
      <div className="text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-indigo-500/10 text-[#FFFFFF] text-xs font-semibold uppercase tracking-wider border border-indigo-500/20">
          <BookOpen className="h-4 w-4 text-[#FFFFFF]" /> Documentation & Guides
        </div>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
          Bengal Admin Documentation
        </h1>
        <p className="text-zinc-400 max-w-2xl mx-auto text-base">
          Temporary demo documentation layout. Comprehensive guides, API references, Firebase SDK setup, and system architecture will be updated shortly.
        </p>
      </div>

      {/* Docs Content Card */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-8 sm:p-10 space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center text-[#FFFFFF]">
            <FileText className="h-5 w-5 text-[#FFFFFF]" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-white">Getting Started</h3>
            <p className="text-xs text-zinc-400">Overview of system guidelines and setup</p>
          </div>
        </div>

        <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
          This documentation section is structured identically to the features architecture. Detailed setup steps for Firebase Admin SDK, Web SDK, authentication flows, and data management will be added here.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
          <div className="bg-zinc-950 border border-zinc-800/80 rounded-xl p-6 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Terminal className="h-4 w-4 text-[#FFFFFF]" /> Quick Start Guide
            </div>
            <p className="text-xs sm:user-sm text-zinc-400">Installation, configuration, and environment variables setup.</p>
          </div>
          <div className="bg-zinc-950 border border-zinc-800/80 rounded-xl p-6 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Code className="h-4 w-4 text-[#FFFFFF]" /> API & SDK Reference
            </div>
            <p className="text-xs sm:text-sm text-zinc-400">Detailed reference for Firebase Web and Admin SDKs.</p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center pt-8 border-t border-zinc-900 text-xs text-zinc-500">
        Bengal Admin App • Documentation Demo State
      </div>
    </div>
  );
}

"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { Sparkles, Database, Server } from "lucide-react";

export default function FeaturesScreen() {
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
          <Sparkles className="h-4 w-4 text-[#FFFFFF]" /> Temporary Demo Mode
        </div>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
          Bengal Admin Features & Firebase Setup
        </h1>
        <p className="text-zinc-400 max-w-2xl mx-auto text-base">
          Temporary demo layout. Core features, Firebase Web/Admin SDK integration, user control, and storage management will be organized and updated shortly.
        </p>
      </div>

      {/* Temporary Demo Content Card */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-8 sm:p-10 space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center text-[#FFFFFF]">
            <Sparkles className="h-5 w-5 text-[#FFFFFF]" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-white">Upcoming Architecture & Features</h3>
            <p className="text-xs text-zinc-400">Under active development & organization</p>
          </div>
        </div>

        <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
          All old demo cards have been cleared. This temporary placeholder is ready for structured updates regarding Firebase Admin SDK, Web SDK, User Data Control, and Storage Management.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
          <div className="bg-zinc-950 border border-zinc-800/80 rounded-xl p-6 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Database className="h-4 w-4 text-[#FFFFFF]" /> Firebase Web SDK
            </div>
            <p className="text-xs sm:text-sm text-zinc-400">Client-side auth, Firestore sync, and storage uploads.</p>
          </div>
          <div className="bg-zinc-950 border border-zinc-800/80 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Server className="h-4 w-4 text-[#FFFFFF]" /> Firebase Admin SDK
            </div>
            <p className="text-xs sm:text-sm text-zinc-400">Server-side security, token verification, and user management.</p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center pt-8 border-t border-zinc-900 text-xs text-zinc-500">
        Bengal Admin App • Temporary Demo State
      </div>
    </div>
  );
}

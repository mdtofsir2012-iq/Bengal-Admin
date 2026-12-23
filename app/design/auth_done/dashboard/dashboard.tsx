"use client";

import React, { useEffect, useState } from "react";
import { User, Shield, Activity, LogOut, CheckCircle, Database } from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
// @ts-ignore
import { collection, query, where, getDocs } from "firebase/firestore";
import { useRouter } from "next/navigation";

export default function DashboardScreen() {
  const router = useRouter();
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        try {
          const q = query(collection(db, "users"), where("uid", "==", user.uid));
          const querySnapshot = await getDocs(q);
          if (!querySnapshot.empty) {
            setUserData(querySnapshot.docs[0].data());
          } else {
            setUserData({
              name: user.displayName || "Admin User",
              email: user.email || "admin@bengaladmin.com",
              username: user.email?.split("@")[0] || "user",
              photoURL: user.photoURL || "",
            });
          }
        } catch (e) {
          setUserData({
            name: user.displayName || "Admin User",
            email: user.email || "admin@bengaladmin.com",
            username: "user",
            photoURL: "",
          });
        }
        setLoading(false);
      } else {
        router.replace("/features");
      }
    });

    return () => unsubscribe();
  }, []);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      router.replace("/");
    } catch (err) {
      console.error("Sign out error:", err);
    }
  };

  if (loading || !userData) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-white">
        <p className="text-sm text-zinc-400">Loading Dashboard...</p>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Dashboard Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-emerald-500/10 text-emerald-400 text-xs font-semibold uppercase tracking-wider border border-emerald-500/20">
            <CheckCircle className="h-4 w-4 text-emerald-400" /> Authentication Successful
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Admin Dashboard
          </h1>
          <p className="text-zinc-400 text-sm">
            Welcome back, {userData?.name || "Admin"}! You are securely connected to Firebase.
          </p>
        </div>

        <button
          onClick={handleSignOut}
          className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-red-600/10 hover:bg-red-600/20 text-red-400 border border-red-500/30 text-sm font-medium transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 text-red-400" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Stats / Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-4">
          <div className="h-10 w-10 rounded-md bg-zinc-950 border border-zinc-800 flex items-center justify-center text-[#FFFFFF]">
            <User className="h-5 w-5 text-[#FFFFFF]" />
          </div>
          <h3 className="text-base font-semibold text-white">User Profile</h3>
          <div className="space-y-1 text-xs text-zinc-400">
            <p><strong className="text-zinc-200">Name:</strong> {userData?.name}</p>
            <p><strong className="text-zinc-200">Username:</strong> <span className="text-zinc-300 font-mono">@{userData?.username}</span></p>
            <p><strong className="text-zinc-200">Email:</strong> {userData?.email}</p>
          </div>
        </div>

        <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-4">
          <div className="h-10 w-10 rounded-md bg-zinc-950 border border-zinc-800 flex items-center justify-center text-[#FFFFFF]">
            <Shield className="h-5 w-5 text-[#FFFFFF]" />
          </div>
          <h3 className="text-base font-semibold text-white">Security & Path</h3>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Data stored at <code className="text-zinc-300 font-mono">/users/{userData?.username}/</code>. Secured via Firestore rules.
          </p>
        </div>

        <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-4">
          <div className="h-10 w-10 rounded-md bg-zinc-950 border border-zinc-800 flex items-center justify-center text-[#FFFFFF]">
            <Database className="h-5 w-5 text-[#FFFFFF]" />
          </div>
          <h3 className="text-base font-semibold text-white">Database Sync</h3>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Real-time synchronization active with Cloud Firestore database.
          </p>
        </div>
      </div>
    </div>
  );
}

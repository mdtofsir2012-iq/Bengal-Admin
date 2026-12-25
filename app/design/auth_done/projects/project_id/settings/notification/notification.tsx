"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";

import UsersNotification from "./users_notification";
import ProductsNotification from "./products_notification";
import BannersNotification from "./banners_notification";
import ControllersNotification from "./controllers_notification";
import OrdersNotification from "./orders_notification";

export default function NotificationScreen() {
  const router = useRouter();
  const { setIsLoading } = useLoading();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "demo_project";

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setIsLoading(loading);
  }, [loading, setIsLoading]);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
      if (currentUser) {
        setLoading(false);
      } else {
        router.replace("/features");
      }
    });

    return () => unsubscribe();
  }, [rawProjectId, router]);

  if (loading) {
    return (
      <div className="space-y-8 pb-12 animate-pulse">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
          <div className="space-y-2">
            <div className="w-48 h-8 bg-zinc-800/80 rounded-md"></div>
            <div className="w-80 h-4 bg-zinc-800/50 rounded-md"></div>
          </div>
        </div>
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-6 space-y-4 shadow-xl">
          <div className="w-48 h-6 bg-zinc-800 rounded"></div>
          <div className="w-full h-16 bg-zinc-800/60 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Notification Settings
            </h1>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Configure notification preferences for project <span className="text-zinc-200 font-mono">{rawProjectId}</span>.
          </p>
        </div>
      </div>

      {/* Users Notification Settings Component */}
      <UsersNotification projectId={rawProjectId} />

      {/* Products Notification Settings Component */}
      <ProductsNotification projectId={rawProjectId} />

      {/* Banners Notification Settings Component */}
      <BannersNotification projectId={rawProjectId} />

      {/* Controllers Notification Settings Component */}
      <ControllersNotification projectId={rawProjectId} />

      {/* Orders Notification Settings Component */}
      <OrdersNotification projectId={rawProjectId} />
    </div>
  );
}

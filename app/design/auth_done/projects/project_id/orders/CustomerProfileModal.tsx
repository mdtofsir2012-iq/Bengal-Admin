"use client";

import React, { useEffect, useState, useMemo } from "react";
import { X } from "lucide-react";
import {
  OrderDataRow,
  detectImageUrl,
  formatImageUrl,
  isVideoUrl,
  fetchCustomerProfileData,
  extractEmailFromOrder,
  extractUserIdFromOrder,
} from "@/lib/controllers/orders";

interface CustomerProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: OrderDataRow | null;
  onViewPhoto?: (url: string, order?: any) => void;
  userDb?: any;
  currentUsername?: string;
  rawProjectId?: string;
}

export default function CustomerProfileModal({
  isOpen,
  onClose,
  order,
  onViewPhoto,
  userDb,
  currentUsername,
  rawProjectId,
}: CustomerProfileModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetchedUserProfile, setFetchedUserProfile] = useState<Record<string, any> | null>(null);

  const orderEmail = useMemo(() => extractEmailFromOrder(order), [order]);
  const orderUserId = useMemo(() => extractUserIdFromOrder(order), [order]);

  useEffect(() => {
    let isMounted = true;

    if (isOpen && order) {
      setShow(true);
      setLoading(true);
      setFetchedUserProfile(null);

      const loadCustomerProfile = async () => {
        try {
          const res = await fetchCustomerProfileData({
            order,
            userDb,
            currentUsername,
            rawProjectId,
          });

          if (isMounted) {
            if (res.matchedDocs.length > 0) {
              setFetchedUserProfile(res.profile);
            }
            setLoading(false);
          }
        } catch (err) {
          console.error("Error fetching customer profile data:", err);
          if (isMounted) setLoading(false);
        }
      };

      loadCustomerProfile();

      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";

      const timer = setTimeout(() => setAnimateIn(true), 20);
      return () => {
        clearTimeout(timer);
      };
    } else {
      setAnimateIn(false);
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      const timer = setTimeout(() => {
        setShow(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen, order, userDb, currentUsername, rawProjectId]);

  useEffect(() => {
    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

  const combinedData = useMemo(() => {
    if (!order) return {};
    if (!fetchedUserProfile) return order;
    return {
      ...order,
      ...fetchedUserProfile,
    };
  }, [order, fetchedUserProfile]);

  // Filter keys strictly belonging to user / customer profile
  const profileKeys = useMemo(() => {
    if (!combinedData) return [];
    const keys = Object.keys(combinedData);

    const filtered = keys.filter((k) => {
      const lower = k.toLowerCase();

      // Exclude order, product, invoice, status, items and system fields
      if (
        lower.includes("order") ||
        lower.includes("item") ||
        lower.includes("product") ||
        lower.includes("quantity") ||
        lower.includes("qty") ||
        lower.includes("price") ||
        lower.includes("total") ||
        lower.includes("subtotal") ||
        lower.includes("grand") ||
        lower.includes("status") ||
        lower.includes("tax") ||
        lower.includes("shippingfee") ||
        lower.includes("shipping_fee") ||
        lower === "id" ||
        lower === "_id" ||
        lower === "__v" ||
        lower === "_collectionpath"
      ) {
        return false;
      }

      // Exclude avatar, photo, image, picture, icon fields since top summary card displays user avatar
      if (
        lower.includes("avatar") ||
        lower.includes("photo") ||
        lower.includes("picture") ||
        lower.includes("pic") ||
        lower.includes("image") ||
        lower.includes("icon") ||
        lower.includes("logo") ||
        lower.includes("media")
      ) {
        return false;
      }

      // Include user / customer / contact / location / role / ID fields
      return (
        lower.includes("user") ||
        lower.includes("customer") ||
        lower.includes("client") ||
        lower.includes("name") ||
        lower.includes("email") ||
        lower.includes("mail") ||
        lower.includes("phone") ||
        lower.includes("mobile") ||
        lower.includes("contact") ||
        lower.includes("address") ||
        lower.includes("city") ||
        lower.includes("country") ||
        lower.includes("zip") ||
        lower.includes("gender") ||
        lower.includes("role") ||
        lower.includes("uid") ||
        lower.includes("date") ||
        lower.includes("created") ||
        lower.includes("time")
      );
    });

    if (filtered.length > 0) return filtered;

    return keys.filter((k) => {
      const lower = k.toLowerCase();
      if (
        lower.includes("avatar") ||
        lower.includes("photo") ||
        lower.includes("picture") ||
        lower.includes("pic") ||
        lower.includes("image") ||
        lower.includes("icon") ||
        lower.includes("logo") ||
        lower.includes("media") ||
        lower === "id" ||
        lower === "_id" ||
        lower === "__v" ||
        lower === "_collectionpath"
      ) {
        return false;
      }
      return (
        lower.includes("name") ||
        lower.includes("user") ||
        lower.includes("customer") ||
        lower.includes("email") ||
        lower.includes("phone") ||
        lower.includes("address")
      );
    });
  }, [combinedData]);

  if (!show || !order) return null;

  const userName =
    fetchedUserProfile?.name ||
    fetchedUserProfile?.customerName ||
    fetchedUserProfile?.customer_name ||
    fetchedUserProfile?.userName ||
    fetchedUserProfile?.user_name ||
    fetchedUserProfile?.fullName ||
    fetchedUserProfile?.displayName ||
    combinedData.customerName ||
    combinedData.customer_name ||
    combinedData.userName ||
    combinedData.user_name ||
    combinedData.name ||
    combinedData.fullName ||
    combinedData.displayName ||
    combinedData.username ||
    "User";

  const userEmail =
    fetchedUserProfile?.email ||
    fetchedUserProfile?.customerEmail ||
    fetchedUserProfile?.userEmail ||
    combinedData.customerEmail ||
    combinedData.customer_email ||
    combinedData.userEmail ||
    combinedData.user_email ||
    combinedData.email ||
    combinedData.mail ||
    orderEmail ||
    "";

  const userId =
    fetchedUserProfile?.id ||
    fetchedUserProfile?.uid ||
    fetchedUserProfile?.userId ||
    combinedData.userId ||
    combinedData.user_id ||
    combinedData.customerId ||
    combinedData.customer_id ||
    combinedData.username ||
    orderUserId ||
    order.id ||
    "";

  const avatarUrl =
    detectImageUrl(fetchedUserProfile || {}) ||
    detectImageUrl(order || {}) ||
    "";

  const formatFieldValue = (val: any) => {
    if (val === null || val === undefined || val === "") return "N/A";
    if (typeof val === "boolean") return val ? "true" : "false";

    if (typeof val === "object") {
      if (typeof val.toDate === "function") {
        try {
          return val.toDate().toLocaleString();
        } catch {}
      }
      if (typeof val.seconds === "number") {
        try {
          return new Date(val.seconds * 1000).toLocaleString();
        } catch {}
      }
      if (val._seconds !== undefined) {
        try {
          return new Date(val._seconds * 1000).toLocaleString();
        } catch {}
      }
      return JSON.stringify(val);
    }

    if (typeof val === "string") {
      if ((val.includes("-") || val.includes("T")) && !isNaN(Date.parse(val))) {
        try {
          return new Date(val).toLocaleString();
        } catch {}
      }
      return val;
    }

    return String(val);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md transition-opacity duration-300 ease-in-out pointer-events-auto ${
        animateIn ? "opacity-100" : "opacity-0"
      }`}
      onClick={onClose}
      onWheel={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onTouchMove={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onScroll={(e) => e.stopPropagation()}
    >
      <div
        className={`relative w-[92%] max-w-md sm:max-w-2xl md:max-w-3xl bg-zinc-900 border border-zinc-700/80 rounded-xl p-5 sm:p-6 shadow-2xl shadow-black/95 space-y-5 text-white transform transition-transform duration-300 ease-out max-h-[85vh] overflow-y-auto ${
          animateIn ? "scale-100 translate-y-0" : "scale-95 translate-y-4"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">User Profile</h3>
            <p className="text-xs text-zinc-400">User profile & account details for {userName}</p>
          </div>
          <button
            onClick={onClose}
            className="px-2.5 py-1.5 rounded-md text-zinc-400 hover:text-white transition-colors hover:bg-zinc-800 flex items-center justify-center cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Summary Card (Main Avatar Display) */}
        {loading ? (
          <div className="p-4 bg-zinc-950/80 border border-zinc-800 rounded-lg space-y-3 animate-pulse">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-zinc-800/80 rounded-full"></div>
              <div className="space-y-2 flex-1">
                <div className="w-36 h-5 bg-zinc-800/60 rounded"></div>
                <div className="w-24 h-3 bg-zinc-800/40 rounded"></div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 bg-zinc-950/80 border border-zinc-800 rounded-lg">
            {avatarUrl ? (
              isVideoUrl(avatarUrl) ? (
                <div
                  className="w-14 h-14 rounded-full overflow-hidden border-2 border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity relative group shrink-0"
                  title="Click to view full screen"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewPhoto?.(avatarUrl, combinedData);
                  }}
                >
                  <video
                    src={avatarUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-cover pointer-events-none"
                  />
                </div>
              ) : (
                <img
                  src={formatImageUrl(avatarUrl, 400)}
                  alt={String(userName || "User")}
                  title="Click to view full screen"
                  className="w-14 h-14 rounded-full object-cover border-2 border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewPhoto?.(avatarUrl, combinedData);
                  }}
                />
              )
            ) : (
              <div className="w-14 h-14 rounded-full bg-zinc-800 border-2 border-zinc-700 flex items-center justify-center text-white text-base font-bold select-none shadow-md shrink-0">
                {(String(userName || "U")[0]).toUpperCase()}
              </div>
            )}
            <div className="text-center sm:text-left space-y-0.5 min-w-0 flex-1">
              <h4 className="text-base sm:text-lg font-extrabold text-white truncate">{userName}</h4>
              {userEmail && <p className="text-xs font-mono text-zinc-400 truncate">{userEmail}</p>}
              {userId && <p className="text-[10px] font-mono text-zinc-600 truncate">USER ID: {userId}</p>}
            </div>
          </div>
        )}

        {/* Dynamic User Profile Fields (Non-duplicate Text Information) */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-pulse">
            <div className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg h-16 bg-zinc-800/20"></div>
            <div className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg h-16 bg-zinc-800/20"></div>
            <div className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg h-16 bg-zinc-800/20"></div>
            <div className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg h-16 bg-zinc-800/20"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
            {profileKeys.map((k) => {
              const val = combinedData[k];

              return (
                <div key={k} className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-lg space-y-1">
                  <span className="text-zinc-400 font-semibold uppercase tracking-wider text-[10px]">{k}</span>
                  <p className="text-zinc-200 font-medium break-all">
                    {formatFieldValue(val)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

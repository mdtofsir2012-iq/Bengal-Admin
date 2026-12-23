"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { ShoppingCart, AlertCircle, MoreHorizontal, Trash2, Eye, Edit3, PackageCheck, User } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, collection, query, where, getDocs, onSnapshot } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";
import { getOrInitUserFirebaseApp } from "@/lib/userDatabaseSdk";
import { subscribeToOrderData, OrderDataRow, formatFirestoreError, detectImageUrl, formatImageUrl, isVideoUrl } from "@/lib/controllers/orders";
import ImageProfileIconView from "@/components/dashboard/media_kits/ImageView";
import DeleteOrderModal from "./DeleteOrderModal";
import ViewOrderModal from "./ViewOrderModal";
import EditOrderModal from "./EditOrderModal";
import OrderStatusModal from "./OrderStatusModal";
import CustomerProfileModal from "./CustomerProfileModal";
import ProjectNotFound from "@/components/dashboard/projects/ProjectNotFound";

interface OrdersScreenProps {
  controllerId?: string;
  controllerName?: string;
  collectionPath?: string;
}

export default function OrdersScreen({
  controllerId = "orders",
  controllerName = "Orders",
  collectionPath = "orders",
}: OrdersScreenProps) {
  const router = useRouter();
  const { setIsLoading } = useLoading();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "demo_project";

  const [loading, setLoading] = useState(true);
  const [projectNotFound, setProjectNotFound] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [projectData, setProjectData] = useState<{ projectName?: string; projectId?: string; apiKey?: string; authDomain?: string; storageBucket?: string; messagingSenderId?: string; appId?: string }>({});
  const [userDb, setUserDb] = useState<any>(null);
  const [currentUsername, setCurrentUsername] = useState<string>("user");
  const [actualProjectId, setActualProjectId] = useState<string>("");
  const [ordersList, setOrdersList] = useState<OrderDataRow[]>([]);
  const [fetchError, setFetchError] = useState("");

  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewerPhotoUrl, setViewerPhotoUrl] = useState<string | null>(null);
  const [viewerUserObj, setViewerUserObj] = useState<OrderDataRow | null>(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedDeleteOrder, setSelectedDeleteOrder] = useState<OrderDataRow | null>(null);

  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedViewOrder, setSelectedViewOrder] = useState<OrderDataRow | null>(null);

  const [isCustomerProfileOpen, setIsCustomerProfileOpen] = useState(false);
  const [selectedProfileOrder, setSelectedProfileOrder] = useState<OrderDataRow | null>(null);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedEditOrder, setSelectedEditOrder] = useState<OrderDataRow | null>(null);

  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [selectedStatusOrder, setSelectedStatusOrder] = useState<OrderDataRow | null>(null);

  const handleOpenViewModal = (order: OrderDataRow) => {
    setSelectedViewOrder(order);
    setIsViewModalOpen(true);
  };

  const handleCloseViewModal = () => {
    setIsViewModalOpen(false);
    setSelectedViewOrder(null);
  };

  const handleOpenCustomerProfile = (order: OrderDataRow) => {
    setSelectedProfileOrder(order);
    setIsCustomerProfileOpen(true);
  };

  const handleCloseCustomerProfile = () => {
    setIsCustomerProfileOpen(false);
    setSelectedProfileOrder(null);
  };

  const handleEditOrderClick = (order: OrderDataRow) => {
    setSelectedEditOrder(order);
    setIsEditModalOpen(true);
  };

  const handleCloseEdit = () => {
    setIsEditModalOpen(false);
    setSelectedEditOrder(null);
  };

  const handleOrderStatusClick = (order: OrderDataRow) => {
    setSelectedStatusOrder(order);
    setIsStatusModalOpen(true);
  };

  const handleCloseStatusModal = () => {
    setIsStatusModalOpen(false);
    setSelectedStatusOrder(null);
  };

  const [activeDropdownOrder, setActiveDropdownOrder] = useState<OrderDataRow | null>(null);
  const [dropdownCoords, setDropdownCoords] = useState<{ top: number; left: number } | null>(null);
  const [animateDropdown, setAnimateDropdown] = useState(false);

  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".more-dropdown-menu") && !target.closest(".more-btn")) {
        setAnimateDropdown(false);
        setTimeout(() => {
          setActiveDropdownOrder(null);
          setDropdownCoords(null);
        }, 200);
      }
    };

    window.addEventListener("click", handleGlobalClick);
    return () => window.removeEventListener("click", handleGlobalClick);
  }, []);

  const handleViewPhoto = (url: string, orderObj?: OrderDataRow | null) => {
    setViewerPhotoUrl(url);
    setViewerUserObj(orderObj || null);
    setIsViewerOpen(true);
  };

  const handleDeleteOrderClick = (order: OrderDataRow) => {
    setSelectedDeleteOrder(order);
    setIsDeleteModalOpen(true);
  };

  const handleCloseDelete = () => {
    setIsDeleteModalOpen(false);
    setSelectedDeleteOrder(null);
  };

  const orderPath = (collectionPath || controllerId || "orders").trim().replace(/^\/+/, "");
  const baseControllerId = controllerId || orderPath || "orders";
  const dynamicTitle = controllerName || "Orders";

  const getUserDbInstance = (projData: any) => {
    if (projData && projData.projectId && projData.apiKey && !projData.apiKey.includes("Dummy")) {
      try {
        const { db: uDb } = getOrInitUserFirebaseApp({
          projectId: projData.projectId,
          apiKey: projData.apiKey,
          authDomain: projData.authDomain,
          storageBucket: projData.storageBucket,
          messagingSenderId: projData.messagingSenderId,
          appId: projData.appId,
        });
        return uDb;
      } catch (err) {
        console.warn("Unable to init live user SDK DB:", err);
      }
    }
    return null;
  };

  const isReady = hasLoadedOnce && !loading && !dataLoading;

  useEffect(() => {
    setIsLoading(!isReady);
  }, [isReady, setIsLoading]);

  useEffect(() => {
    let isMounted = true;

    const unsubscribeAuth = auth.onAuthStateChanged(async (currentUser) => {
      if (currentUser && isMounted) {
        try {
          let uName = currentUser.email?.split("@")[0] || "user";
          const q = query(collection(db, "users"), where("uid", "==", currentUser.uid));
          const querySnapshot = await getDocs(q);
          if (!querySnapshot.empty) {
            const userData = querySnapshot.docs[0].data();
            if (userData.username) uName = userData.username;
          }
          if (isMounted) setCurrentUsername(uName);

          let targetDocId = rawProjectId;
          const projRef = doc(db, "users", uName, "projects", rawProjectId);
          const projSnap = await getDoc(projRef);

          if (projSnap.exists()) {
            targetDocId = projSnap.id;
            const pData = projSnap.data();
            if (isMounted) {
              setProjectData(pData);
              setUserDb(getUserDbInstance(pData));
              setActualProjectId(targetDocId);
            }
          } else {
            const qProj = query(collection(db, "users", uName, "projects"), where("projectId", "==", rawProjectId));
            const qSnap = await getDocs(qProj);
            if (!qSnap.empty) {
              targetDocId = qSnap.docs[0].id;
              const pData = qSnap.docs[0].data();
              if (isMounted) {
                setProjectData(pData);
                setUserDb(getUserDbInstance(pData));
                setActualProjectId(targetDocId);
              }
            } else if (isMounted) {
              setProjectNotFound(true);
              setLoading(false);
              setDataLoading(false);
              return;
            }
          }
        } catch (err) {
          console.error("Error initializing orders screen:", err);
        } finally {
          if (isMounted) setLoading(false);
        }
      } else {
        if (isMounted) {
          router.replace("/features");
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribeAuth();
    };
  }, [rawProjectId, router]);

  useEffect(() => {
    if (!currentUsername || !actualProjectId || !orderPath) return;
    setDataLoading(true);
    setHasLoadedOnce(false);
    setFetchError("");

    let liveDocs: OrderDataRow[] = [];
    let adminDbDocs: OrderDataRow[] = [];
    let liveLoaded = false;
    let adminLoaded = false;

    const updateCombinedData = () => {
      const map = new Map<string, OrderDataRow>();
      liveDocs.forEach((doc) => map.set(doc.id, { ...doc }));
      adminDbDocs.forEach((doc) => {
        const existing = map.get(doc.id);
        if (existing) {
          map.set(doc.id, { ...existing, ...doc });
        } else {
          map.set(doc.id, { ...doc });
        }
      });
      const combined = Array.from(map.values());
      setOrdersList(combined);

      if ((liveLoaded && adminLoaded) || combined.length > 0) {
        setDataLoading(false);
        setHasLoadedOnce(true);
      }
    };

    let unsubLive: () => void = () => {};
    if (userDb) {
      try {
        const liveCollRef = collection(userDb, orderPath);
        unsubLive = onSnapshot(
          liveCollRef,
          (snapshot: any) => {
            liveDocs = snapshot.docs.map((d: any) => ({
              id: d.id,
              ...d.data(),
            }));
            liveLoaded = true;
            updateCombinedData();
          },
          (err: any) => {
            console.warn(`Live ${orderPath} subscription warning:`, err);
            liveLoaded = true;
            updateCombinedData();
          }
        );
      } catch {
        liveLoaded = true;
      }
    } else {
      liveLoaded = true;
    }

    const adminDocsRef = collection(db, "users", currentUsername, "projects", actualProjectId, "db_collections", orderPath, "docs");
    const unsubAdmin = onSnapshot(
      adminDocsRef,
      (snapshot: any) => {
        adminDbDocs = snapshot.docs.map((d: any) => ({
          id: d.id,
          ...d.data(),
        }));
        adminLoaded = true;
        updateCombinedData();
      },
      (err: any) => {
        console.warn(`Admin db ${orderPath} subscription warning:`, err);
        adminLoaded = true;
        updateCombinedData();
      }
    );

    return () => {
      unsubLive();
      unsubAdmin();
    };
  }, [orderPath, userDb, currentUsername, rawProjectId, actualProjectId]);

  const dynamicColumns = useMemo(() => {
    const keysSet = new Set<string>();
    ordersList.forEach((order) => {
      Object.keys(order).forEach((k) => {
        if (k !== "id" && k !== "_id" && k !== "__v") {
          keysSet.add(k);
        }
      });
    });
    const allKeys = Array.from(keysSet);

    const primaryKeys = allKeys.filter((k) => /order|number|code|id|title|name|customer|client|user/i.test(k));
    const amountKeys = allKeys.filter((k) => !primaryKeys.includes(k) && /price|total|amount|cost|subtotal|tax|shipping|discount|grand/i.test(k));
    const statusKeys = allKeys.filter((k) => !primaryKeys.includes(k) && !amountKeys.includes(k) && /status|state|paid|payment|fulfillment|stage/i.test(k));
    const dateKeys = allKeys.filter((k) => !primaryKeys.includes(k) && !amountKeys.includes(k) && !statusKeys.includes(k) && /date|time|at|created|updated|placed|delivered/i.test(k));
    const otherKeys = allKeys.filter((k) => !primaryKeys.includes(k) && !amountKeys.includes(k) && !statusKeys.includes(k) && !dateKeys.includes(k));

    return [...primaryKeys, ...amountKeys, ...statusKeys, ...otherKeys, ...dateKeys];
  }, [ordersList]);

  const formatColumnHeader = (col: string) => {
    return col
      .replace(/([A-Z])/g, " $1")
      .replace(/_/g, " ")
      .trim()
      .toUpperCase();
  };

  const formatDate = (val: any) => {
    if (!val) return "N/A";
    try {
      if (typeof val === "object" && typeof val.toDate === "function") {
        return val.toDate().toLocaleString();
      }
      if (val instanceof Date) {
        return val.toLocaleString();
      }
      if (typeof val === "object" && val !== null) {
        const secs = val.seconds ?? val._seconds;
        const nanos = val.nanoseconds ?? val._nanoseconds ?? 0;
        if (typeof secs === "number") {
          const millis = secs * 1000 + nanos / 1000000;
          const d = new Date(millis);
          if (!isNaN(d.getTime())) {
            return d.toLocaleString();
          }
        }
      }
      if (typeof val === "string") {
        const d = new Date(val);
        if (!isNaN(d.getTime())) {
          return d.toLocaleString();
        }
      }
    } catch {
      // fallback
    }
    return String(val);
  };

  const formatCellValue = (key: string, val: any) => {
    if (val === null || val === undefined) return "N/A";

    if (
      val instanceof Date ||
      (typeof val === "object" && typeof val.toDate === "function") ||
      (typeof val === "object" && val !== null && (val.seconds !== undefined || val._seconds !== undefined))
    ) {
      return formatDate(val);
    }

    if (typeof val === "string") {
      if ((val.includes("T") && val.includes("Z")) || (/^\d{4}-\d{2}-\d{2}/.test(val) && !isNaN(Date.parse(val)))) {
        const parsed = new Date(val);
        if (!isNaN(parsed.getTime())) {
          return parsed.toLocaleString();
        }
      }
    }

    const lowerKey = key.toLowerCase();
    if (lowerKey.includes("date") || lowerKey.includes("time") || lowerKey.includes("at") || lowerKey.includes("created") || lowerKey.includes("updated") || lowerKey.includes("timestamp")) {
      return formatDate(val);
    }

    if (typeof val === "boolean") {
      return val ? "true" : "false";
    }
    if (typeof val === "object") {
      return JSON.stringify(val);
    }
    return String(val);
  };

  if (!isReady) {
    return (
      <div className="space-y-8 pb-12 animate-pulse">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
          <div className="space-y-2">
            <div className="w-48 h-8 bg-zinc-800/80 rounded-md"></div>
            <div className="w-32 h-3 bg-zinc-800/60 rounded-md"></div>
            <div className="w-64 h-4 bg-zinc-800/40 rounded-md"></div>
          </div>
        </div>
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <div className="w-12 h-4 bg-zinc-800/80 rounded"></div>
            <div className="w-32 h-4 bg-zinc-800/60 rounded"></div>
            <div className="w-48 h-4 bg-zinc-800/50 rounded"></div>
            <div className="w-20 h-4 bg-zinc-800/40 rounded"></div>
          </div>
          <div className="space-y-3 pt-2">
            <div className="w-full h-12 bg-zinc-800/40 rounded-md"></div>
            <div className="w-full h-12 bg-zinc-800/30 rounded-md"></div>
            <div className="w-full h-12 bg-zinc-800/20 rounded-md"></div>
          </div>
        </div>
      </div>
    );
  }

  if (projectNotFound) {
    return <ProjectNotFound projectId={rawProjectId} />;
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Top Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {dynamicTitle}
          </h1>
          <p className="text-[11px] font-mono text-zinc-500 mt-1.5 uppercase tracking-wider">
            CONTROLLER ID: <span className="text-blue-400">{baseControllerId}</span>
          </p>
          <p className="text-xs text-zinc-400 mt-1">
            Manage data for project <span className="text-zinc-200 font-mono">{projectData?.projectId || rawProjectId}</span>.
          </p>
        </div>
      </div>

      {/* Main Data Container */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-6 space-y-6 shadow-xl">
        {fetchError && (
          <div className="p-4 rounded-md bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
        )}

        {ordersList.length === 0 ? (
          !hasLoadedOnce || dataLoading ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-xs text-zinc-500 animate-pulse">Loading records...</p>
            </div>
          ) : (
            <div className="py-16 text-center space-y-3 border border-dashed border-zinc-800 rounded-md">
              <img
                src="/images/empty_data.gif"
                alt="No ordersFound"
                className="w-28 h-28 sm:w-32 sm:h-32 mx-auto object-contain opacity-90 select-none pointer-events-none drop-shadow-md"
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                onDragStart={(e) => e.preventDefault()}
              />
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">
                  No {controllerName ? controllerName.toLowerCase() : "orders"} found
                </p>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  No records found for this project yet.
                </p>
              </div>
            </div>
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 text-xs font-semibold text-zinc-400 bg-zinc-950/60">
                  <th className="py-3 px-4 w-16 border-r border-zinc-800">SL</th>
                  {dynamicColumns.map((col) => (
                    <th key={col} className="py-3 px-4 border-r border-zinc-800 whitespace-nowrap text-center">
                      {formatColumnHeader(col)}
                    </th>
                  ))}
                  <th className="py-3 px-4 w-28 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 text-xs font-mono">
                {ordersList.map((docItem, index) => (
                  <tr
                    key={docItem.id}
                    className="hover:bg-zinc-800/40 transition-colors"
                    style={{ backgroundColor: index % 2 === 0 ? "#0E0E10" : "#0B0B0D" }}
                  >
                    <td className="py-3.5 px-4 font-bold text-zinc-400 align-middle w-16 border-r border-zinc-800">
                      {index + 1}
                    </td>
                    {dynamicColumns.map((col) => {
                      const val = docItem[col];
                      const displayVal = formatCellValue(col, val);
                      const detectedImg = typeof val === "string" ? detectImageUrl(val) : null;
                      const isPrimary = /order|number|code|id|name|customer|client|user/i.test(col);

                      return (
                        <td
                          key={col}
                          className={`py-3.5 px-4 align-middle border-r border-zinc-800 whitespace-nowrap ${
                            isPrimary ? "font-bold text-white" : "text-zinc-300"
                          }`}
                          title={String(val ?? "")}
                        >
                          {detectedImg ? (
                            <div className="flex justify-center">
                              {isVideoUrl(detectedImg) ? (
                                <div
                                  className="w-9 h-9 rounded-full overflow-hidden border border-zinc-700 cursor-pointer hover:opacity-90 transition-opacity relative group"
                                  title="Click to view full screen"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleViewPhoto(detectedImg, docItem);
                                  }}
                                >
                                  <video
                                    src={detectedImg}
                                    autoPlay
                                    loop
                                    muted
                                    playsInline
                                    className="w-full h-full object-cover pointer-events-none"
                                  />
                                </div>
                              ) : (
                                <img
                                  src={formatImageUrl(detectedImg, 400)}
                                  alt={col}
                                  title="Click to view full screen"
                                  className="w-9 h-9 rounded-full object-cover border border-zinc-700 cursor-pointer hover:opacity-90 transition-opacity"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleViewPhoto(detectedImg, docItem);
                                  }}
                                />
                              )}
                            </div>
                          ) : (
                            displayVal
                          )}
                        </td>
                      );
                    })}
                    <td className="py-3.5 px-4 align-middle text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          if (activeDropdownOrder?.id === docItem.id) {
                            setAnimateDropdown(false);
                            setTimeout(() => {
                              setActiveDropdownOrder(null);
                              setDropdownCoords(null);
                            }, 200);
                          } else {
                            setDropdownCoords({
                              top: rect.bottom + 6,
                              left: rect.left - 20,
                            });
                            setActiveDropdownOrder(docItem);
                            requestAnimationFrame(() => setAnimateDropdown(true));
                          }
                        }}
                        className="px-3 py-1.5 rounded-md bg-zinc-900/80 border border-zinc-800 hover:border-zinc-600 hover:bg-zinc-800 text-zinc-200 hover:text-white text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 justify-center shadow-sm group more-btn"
                        title="More options"
                      >
                        <MoreHorizontal className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" />
                        <span>More</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Full-screen Image Profile Viewer Modal */}
      {isViewerOpen && viewerPhotoUrl && (
        <ImageProfileIconView
          imageUrl={viewerPhotoUrl}
          displayName={
            viewerUserObj?.customerName ||
            viewerUserObj?.customer_name ||
            viewerUserObj?.userName ||
            viewerUserObj?.user_name ||
            viewerUserObj?.name ||
            viewerUserObj?.id ||
            "Order Customer"
          }
          isOpen={isViewerOpen}
          onClose={() => {
            setIsViewerOpen(false);
            setViewerPhotoUrl(null);
            setViewerUserObj(null);
          }}
        />
      )}

      {/* Action Dropdown Menu */}
      {activeDropdownOrder && dropdownCoords && (
        <div
          className={`fixed z-50 w-48 bg-zinc-900 border border-zinc-800 rounded-lg shadow-2xl py-1 text-left font-sans transform transition-[opacity,transform] duration-200 ease-out origin-top more-dropdown-menu ${
            animateDropdown ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 -translate-y-1 pointer-events-none"
          }`}
          style={{ top: `${dropdownCoords.top}px`, left: `${dropdownCoords.left}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              setAnimateDropdown(false);
              const o = activeDropdownOrder;
              setTimeout(() => {
                setActiveDropdownOrder(null);
                setDropdownCoords(null);
                handleOpenCustomerProfile(o);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer text-left group"
          >
            <User className="w-4 h-4 text-zinc-400 group-hover:text-white transition-colors" />
            <span className="truncate">User Profile</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAnimateDropdown(false);
              const o = activeDropdownOrder;
              setTimeout(() => {
                setActiveDropdownOrder(null);
                setDropdownCoords(null);
                handleOpenViewModal(o);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer text-left border-t border-zinc-800 group"
          >
            <Eye className="w-4 h-4 text-zinc-400 group-hover:text-white transition-colors" />
            <span className="truncate">View Order</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAnimateDropdown(false);
              const o = activeDropdownOrder;
              setTimeout(() => {
                setActiveDropdownOrder(null);
                setDropdownCoords(null);
                handleEditOrderClick(o);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer text-left border-t border-zinc-800 group"
          >
            <Edit3 className="w-4 h-4 text-zinc-400 group-hover:text-white transition-colors" />
            <span className="truncate">Edit Order</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAnimateDropdown(false);
              const o = activeDropdownOrder;
              setTimeout(() => {
                setActiveDropdownOrder(null);
                setDropdownCoords(null);
                handleOrderStatusClick(o);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer text-left border-t border-zinc-800 group"
          >
            <PackageCheck className="w-4 h-4 text-zinc-400 group-hover:text-white transition-colors" />
            <span className="truncate">Order Status</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAnimateDropdown(false);
              const o = activeDropdownOrder;
              setTimeout(() => {
                setActiveDropdownOrder(null);
                setDropdownCoords(null);
                handleDeleteOrderClick(o);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-red-400 hover:text-red-300 hover:bg-zinc-800 grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer text-left border-t border-zinc-800 group"
          >
            <Trash2 className="w-4 h-4 text-red-400 group-hover:text-red-300 transition-colors" />
            <span className="truncate">Delete Order</span>
          </button>
        </div>
      )}

      {/* View Order Modal */}
      {isViewModalOpen && selectedViewOrder && (
        <ViewOrderModal
          isOpen={isViewModalOpen}
          onClose={handleCloseViewModal}
          order={selectedViewOrder}
          allColumns={dynamicColumns}
          onViewPhoto={handleViewPhoto}
        />
      )}

      {/* User Profile Modal */}
      {isCustomerProfileOpen && selectedProfileOrder && (
        <CustomerProfileModal
          isOpen={isCustomerProfileOpen}
          onClose={handleCloseCustomerProfile}
          order={selectedProfileOrder}
          userDb={userDb}
          currentUsername={currentUsername}
          rawProjectId={rawProjectId}
          onViewPhoto={handleViewPhoto}
        />
      )}

      {/* Edit Order Modal */}
      {isEditModalOpen && selectedEditOrder && (
        <EditOrderModal
          isOpen={isEditModalOpen}
          onClose={handleCloseEdit}
          order={selectedEditOrder}
          orderPath={orderPath}
          onUpdated={(updated) => {
            setOrdersList((prev) =>
              prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
            );
          }}
          userDb={userDb}
          currentUsername={currentUsername}
          rawProjectId={rawProjectId}
          allColumns={dynamicColumns}
          onViewPhoto={handleViewPhoto}
        />
      )}

      {/* Order Status Modal */}
      {isStatusModalOpen && selectedStatusOrder && (
        <OrderStatusModal
          isOpen={isStatusModalOpen}
          onClose={handleCloseStatusModal}
          order={selectedStatusOrder}
          orderPath={orderPath}
          onUpdated={(updated) => {
            setOrdersList((prev) =>
              prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
            );
          }}
          userDb={userDb}
          currentUsername={currentUsername}
          rawProjectId={rawProjectId}
          onViewPhoto={handleViewPhoto}
        />
      )}

      {/* Delete Order Modal */}
      {isDeleteModalOpen && selectedDeleteOrder && (
        <DeleteOrderModal
          isOpen={isDeleteModalOpen}
          onClose={handleCloseDelete}
          order={selectedDeleteOrder}
          orderPath={orderPath}
          onDeleted={(deletedId) => {
            setOrdersList((prev) => prev.filter((item) => item.id !== deletedId));
          }}
          userDb={userDb}
          currentUsername={currentUsername}
          rawProjectId={rawProjectId}
          onViewPhoto={handleViewPhoto}
        />
      )}
    </div>
  );
}

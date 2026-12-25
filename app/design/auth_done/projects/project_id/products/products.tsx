"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Package, AlertCircle, MoreHorizontal, Edit3, Trash2, Download, PackageCheck, PackageX, Eye, TrendingUp, TrendingDown, Layers, AlertTriangle, X, Film, Play, Tag } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, collection, query, where, getDocs, onSnapshot } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";
import { subscribeToProductData, ProductDataRow, formatFirestoreError, getProductImageUrl, detectImageUrl, formatImageUrl, isVideoUrl, checkProductStockQtyCapability, checkProductLowStockThresholdCapability, WORLD_CURRENCIES, isDownloadLinkField, isScreenshotField, getProductScreenshotUrl, detectScreenshotUrl, isVideoField, detectVideoUrl, VideoProductView, getYouTubeThumbnail, isYouTubeUrl, STANDARD_PRICE_FIELDS } from "@/lib/controllers/products";
import ImageProfileIconView from "@/components/dashboard/media_kits/ImageView";
import { getOrInitUserFirebaseApp } from "@/lib/userDatabaseSdk";
import StockQuantityModal from "./inventory/StockQuantityModal";
import LowStockThresholdModal from "./inventory/LowStockThresholdModal";
import EditProductModal from "./EditProductModal";
import DeleteProductModal from "./DeleteProductModal";
import StockStatusModal from "./inventory/StockStatusModal";
import ViewProductModal from "./ViewProductModal";
import ProjectNotFound from "@/components/dashboard/projects/ProjectNotFound";
import AdjustPriceModal from "./pricing/AdjustPriceModal";

function VideoThumbnailCell({ src, onClick }: { src: string; onClick: () => void }) {
  const isYT = isYouTubeUrl(src);
  const ytThumb = isYT ? getYouTubeThumbnail(src, "hq") : null;

  return (
    <div
      className="w-12 h-10 rounded object-cover border border-zinc-700 shadow-md cursor-pointer hover:opacity-95 transition-opacity relative group overflow-hidden bg-zinc-950 flex items-center justify-center"
      title="Click to play demo video"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {isYT && ytThumb ? (
        <img src={ytThumb} alt="Video thumbnail" className="w-full h-full object-cover" />
      ) : (
        <video
          src={src}
          preload="metadata"
          muted
          playsInline
          className="w-full h-full object-cover pointer-events-none"
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            if (v.duration && !isNaN(v.duration) && isFinite(v.duration) && v.duration > 0) {
              try {
                v.currentTime = v.duration / 2;
              } catch {}
            }
          }}
          onSeeked={(e) => {
            e.currentTarget.pause();
          }}
        />
      )}
      <div className="absolute inset-0 bg-black/30 group-hover:bg-black/10 transition-colors flex items-center justify-center">
        <Play className="w-4 h-4 text-white drop-shadow-md fill-white" />
      </div>
    </div>
  );
}

export default function ProductsScreen({ controllerId, controllerName, collectionPath }: { controllerId?: string; controllerName?: string; collectionPath?: string }) {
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
  const [userPath, setUserPath] = useState("products");
  const [actualProjectId, setActualProjectId] = useState<string>("");
  const [baseControllerId, setBaseControllerId] = useState<string>("products");
  const [dynamicTitle, setDynamicTitle] = useState(controllerName || "Products");
  const [productsList, setProductsList] = useState<ProductDataRow[]>([]);
  const [fetchError, setFetchError] = useState("");

  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewerPhotoUrl, setViewerPhotoUrl] = useState<string | null>(null);
  const [viewerProductObj, setViewerProductObj] = useState<ProductDataRow | null>(null);

  const handleViewPhoto = (url: string, prodObj?: ProductDataRow | null) => {
    setViewerPhotoUrl(url);
    setViewerProductObj(prodObj || null);
    setIsViewerOpen(true);
  };

  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedViewProduct, setSelectedViewProduct] = useState<ProductDataRow | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedEditProduct, setSelectedEditProduct] = useState<ProductDataRow | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedDeleteProduct, setSelectedDeleteProduct] = useState<ProductDataRow | null>(null);
  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [selectedStockProduct, setSelectedStockProduct] = useState<ProductDataRow | null>(null);
  const [isStockQtyModalOpen, setIsStockQtyModalOpen] = useState(false);
  const [selectedStockQtyProduct, setSelectedStockQtyProduct] = useState<ProductDataRow | null>(null);
  const [isPriceModalOpen, setIsPriceModalOpen] = useState(false);
  const [selectedPriceProduct, setSelectedPriceProduct] = useState<ProductDataRow | null>(null);
  const [isLowStockThresholdModalOpen, setIsLowStockThresholdModalOpen] = useState(false);
  const [selectedLowStockProduct, setSelectedLowStockProduct] = useState<ProductDataRow | null>(null);

  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [selectedVideoUrl, setSelectedVideoUrl] = useState<string | null>(null);
  const [selectedVideoProduct, setSelectedVideoProduct] = useState<ProductDataRow | null>(null);

  const previousStockMapRef = useRef<Map<string, number>>(new Map());
  const lastAlertTimestampMapRef = useRef<Map<string, number>>(new Map());
  const deletedProductIdsRef = useRef<Set<string>>(new Set());
  const prevProductsRef = useRef<Map<string, ProductDataRow>>(new Map());
  const isInitialStockLoadRef = useRef(true);
  const [realtimeToastNotification, setRealtimeToastNotification] = useState<{
    id: string;
    productName: string;
    actionText: string;
    detailsText?: string;
    isDeletion?: boolean;
  } | null>(null);

  const [activeDropdownProduct, setActiveDropdownProduct] = useState<ProductDataRow | null>(null);
  const [dropdownCoords, setDropdownCoords] = useState<{ top: number; left: number } | null>(null);
  const [dropdownAlign, setDropdownAlign] = useState<"down" | "up">("down");
  const [dropdownOpenUp, setDropdownOpenUp] = useState(false);
  const [animateDropdown, setAnimateDropdown] = useState(false);
  const tableContainerRef = useRef<HTMLDivElement>(null);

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

  const handleViewProductClick = (product: UserDataRow) => {
    setSelectedViewProduct(product);
    setIsViewModalOpen(true);
  };

  const handleCloseView = () => {
    setIsViewModalOpen(false);
    setSelectedViewProduct(null);
  };

  const handleEditProductClick = (product: UserDataRow) => {
    setSelectedEditProduct(product);
    setIsEditModalOpen(true);
  };

  const handleCloseEdit = () => {
    setIsEditModalOpen(false);
    setSelectedEditProduct(null);
  };

  const handleDeleteProductClick = (product: UserDataRow) => {
    setSelectedDeleteProduct(product);
    setIsDeleteModalOpen(true);
  };

  const handleCloseDelete = () => {
    setIsDeleteModalOpen(false);
    setSelectedDeleteProduct(null);
  };

  const handleStockCheckClick = (product: UserDataRow) => {
    setSelectedStockProduct(product);
    setIsStockModalOpen(true);
  };

  const handleCloseStock = () => {
    setIsStockModalOpen(false);
    setSelectedStockProduct(null);
  };

  const handleStockQtyClick = (product: UserDataRow) => {
    setSelectedStockQtyProduct(product);
    setIsStockQtyModalOpen(true);
  };

  const handleCloseStockQty = () => {
    setIsStockQtyModalOpen(false);
    setSelectedStockQtyProduct(null);
  };

  const handleAdjustPriceClick = (product: UserDataRow) => {
    setSelectedPriceProduct(product);
    setIsPriceModalOpen(true);
  };

  const handleClosePrice = () => {
    setIsPriceModalOpen(false);
    setSelectedPriceProduct(null);
  };

  const handleLowStockThresholdClick = (product: UserDataRow) => {
    setSelectedLowStockProduct(product);
    setIsLowStockThresholdModalOpen(true);
  };

  const handleCloseLowStockThreshold = () => {
    setIsLowStockThresholdModalOpen(false);
    setSelectedLowStockProduct(null);
  };

  const handleWatchVideoClick = (product: UserDataRow, url?: string) => {
    const videoSrc = url || product?.video || product?.videoUrl || "";
    setSelectedVideoUrl(videoSrc);
    setSelectedVideoProduct(product);
    setIsVideoModalOpen(true);
  };

  const handleCloseVideoModal = () => {
    setIsVideoModalOpen(false);
    setSelectedVideoUrl(null);
    setSelectedVideoProduct(null);
  };

  const extractProductPrice = (p: UserDataRow | null | undefined): string | number | undefined => {
    if (!p) return undefined;
    for (const field of STANDARD_PRICE_FIELDS) {
      if (p[field] !== undefined && p[field] !== null && p[field] !== "") {
        return p[field];
      }
    }
    const keys = Object.keys(p).filter((k) => k !== "id");
    const priceKey = keys.find(
      (k) => /price|cost|amount|rate/i.test(k) && !k.endsWith("Status") && !k.endsWith("De") && !k.endsWith("In")
    );
    if (priceKey && p[priceKey] !== undefined && p[priceKey] !== null) {
      return p[priceKey];
    }
    return undefined;
  };

  const getEffectivePrice = (p: Record<string, any> | null | undefined): string => {
    if (!p) return "N/A";
    const base = extractProductPrice(p);
    const keys = Object.keys(p).filter((k) => k !== "id");
    const priceKey = keys.find((k) => /price|cost|amount|rate/i.test(k) && !k.endsWith("Status") && !k.endsWith("De") && !k.endsWith("In")) || "price";
    const statusKey = `${priceKey}Status`;
    const deKey = `${priceKey}De`;
    const inKey = `${priceKey}In`;

    if (p[statusKey] === "decrease" && p[deKey]) {
      return String(p[deKey]);
    }
    if (p[statusKey] === "increase" && p[inKey]) {
      return String(p[inKey]);
    }
    return base !== undefined && base !== null && base !== "" ? String(base) : "N/A";
  };

  const getChangedLabels = (oldObj: any, newObj: any): string[] => {
    if (!oldObj || !newObj) return [];
    const changed: string[] = [];
    const ignoreKeys = new Set(["id", "updatedAt", "updated_at", "lastModified", "timestamp"]);
    const allKeys = Array.from(new Set([...Object.keys(oldObj), ...Object.keys(newObj)]));
    for (const key of allKeys) {
      if (ignoreKeys.has(key)) continue;
      if (String(oldObj[key] ?? "") !== String(newObj[key] ?? "")) {
        let label = key
          .replace(/_/g, " ")
          .replace(/([A-Z])/g, " $1")
          .toLowerCase()
          .replace(/\b\w/g, (c) => c.toUpperCase())
          .trim();
        changed.push(label);
      }
    }
    return changed;
  };

  const triggerProductEventNotification = (eventType: "added" | "modified" | "deleted", prod: ProductDataRow, changedFields: string[] = []) => {
    const productsNotif = (projectData as any)?.notificationSettings?.products;
    const isInAppEnabled = productsNotif ? (productsNotif.inAppNotif ?? true) !== false : true;
    const isPushEnabled = productsNotif ? (productsNotif.pushNotif ?? false) === true : false;

    const prodName = prod.name || prod.title || prod.productName || prod.label || prod.id || "Product";
    let actionTitle = "Product Updated";
    let details = "Details updated";

    if (eventType === "added") {
      actionTitle = "New Product Added";
      details = "Product was added to catalog";
    } else if (eventType === "deleted") {
      actionTitle = "Product Deleted";
      details = "Deleted from catalog";
    } else {
      actionTitle = "Product Updated";
      details = changedFields.length > 0 ? `Updated: ${changedFields.join(", ")}` : "Details updated";
    }

    if (isInAppEnabled) {
      setRealtimeToastNotification({
        id: prod.id + "_" + Date.now(),
        productName: String(prodName),
        actionText: actionTitle,
        detailsText: details,
        isDeletion: eventType === "deleted",
      });
      setTimeout(() => {
        setRealtimeToastNotification(null);
      }, 5000);
    }

    if (isPushEnabled && typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      try {
        const notifTitle = `Bengal Admin • ${actionTitle}`;
        const notifBody = `Product: ${prodName}\n${details}\nProject: ${actualProjectId || rawProjectId}`;
        new Notification(notifTitle, {
          body: notifBody,
          icon: "/favicon.webp",
          badge: "/favicon.webp",
        });
      } catch (e) {
        console.error("Error triggering push notification for product event:", e);
      }
    }
  };

  const handleProductUpdated = (updatedProduct: UserDataRow) => {
    const oldProd = productsList.find((p) => p.id === updatedProduct.id);
    const mergedProduct = { ...(oldProd || {}), ...updatedProduct };

    setProductsList((prev) =>
      prev.map((p) => (p.id === updatedProduct.id ? mergedProduct : p))
    );

    if (!oldProd) return;

    const changedFields = getChangedLabels(oldProd, mergedProduct);
    if (changedFields.length > 0) {
      triggerProductEventNotification("modified", mergedProduct, changedFields);
    }
  };

  const handleProductDeleted = (productId: string) => {
    const deletedProdObj = productsList.find((p) => p.id === productId) || selectedDeleteProduct;
    deletedProductIdsRef.current.add(productId);
    setProductsList((prev) => prev.filter((p) => p.id !== productId));

    const productsNotif = (projectData as any)?.notificationSettings?.products;
    const isInAppEnabled = productsNotif ? (productsNotif.inAppNotif ?? productsNotif.deleteProductInAppNotif ?? true) !== false : true;
    const isPushEnabled = productsNotif ? (productsNotif.pushNotif ?? productsNotif.deleteProductPushNotif ?? false) === true : false;

    const prodName = deletedProdObj?.name || deletedProdObj?.title || deletedProdObj?.productName || deletedProdObj?.label || productId || "Product";

    if (isInAppEnabled) {
      setRealtimeToastNotification({
        id: productId + "_" + Date.now(),
        productName: String(prodName),
        actionText: "Product Deleted",
        detailsText: "Deleted from catalog",
        isDeletion: true,
      });
      setTimeout(() => {
        setRealtimeToastNotification(null);
      }, 5000);
    }

    if (isPushEnabled && typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      try {
        const notifTitle = `Bengal Admin • Product Deleted`;
        const notifBody = `Product: ${prodName}\nDeleted from catalog\nProject: ${actualProjectId || rawProjectId}`;
        new Notification(notifTitle, {
          body: notifBody,
          icon: "/favicon.webp",
          badge: "/favicon.webp",
        });
      } catch (e) {
        console.error("Error triggering push notification for product deletion:", e);
      }
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest(".more-dropdown-menu") || target.closest(".more-btn")) {
        return;
      }
      setAnimateDropdown(false);
      setTimeout(() => {
        setActiveDropdownProduct(null);
        setDropdownCoords(null);
      }, 200);
    };
    if (activeDropdownProduct) {
      const timer = setTimeout(() => {
        document.addEventListener("click", handleClickOutside);
      }, 50);

      const handleScroll = () => {
        setAnimateDropdown(false);
        setTimeout(() => {
          setActiveDropdownProduct(null);
          setDropdownCoords(null);
        }, 200);
      };
      window.addEventListener("scroll", handleScroll, { capture: true });

      return () => {
        clearTimeout(timer);
        document.removeEventListener("click", handleClickOutside);
        window.removeEventListener("scroll", handleScroll, { capture: true });
      };
    } else {
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    }
  }, [activeDropdownProduct]);

  useEffect(() => {
    setIsLoading(loading || (dataLoading && !hasLoadedOnce));
  }, [loading, dataLoading, hasLoadedOnce]);

  // Step 1: Find project info and configured products path with Route Security Guard
  useEffect(() => {
    let isMounted = true;
    let unsubController: (() => void) | null = null;

    const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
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

          let controllerFound = false;
          if (collectionPath) {
             if (isMounted) {
                setUserPath(collectionPath);
                if (controllerName) setDynamicTitle(controllerName);
                if (controllerId) setBaseControllerId(controllerId.replace("preset_", "").trim());
             }
             if (controllerId) {
                try {
                   const docRef = doc(db, "users", uName, "projects", targetDocId, "controller", controllerId);
                   const docSnap = await getDoc(docRef);
                   if (docSnap.exists()) {
                      const data = docSnap.data();
                      if (data.name && isMounted) setDynamicTitle(data.name.trim());
                      if (data.id && isMounted) setBaseControllerId(data.id.replace("preset_", "").trim());
                   } else {
                      const controllersQuery = query(
                        collection(db, "users", uName, "projects", targetDocId, "controller"),
                        where("path", "==", collectionPath)
                      );
                      const querySnap = await getDocs(controllersQuery);
                      if (!querySnap.empty) {
                         const data = querySnap.docs[0].data();
                         if (data.name && isMounted) setDynamicTitle(data.name.trim());
                         if (data.id && isMounted) setBaseControllerId(data.id.replace("preset_", "").trim());
                      }
                   }
                } catch (e) {}
             }
             controllerFound = true;
          } else if (controllerId) {
             const docRef = doc(db, "users", uName, "projects", targetDocId, "controller", controllerId);
             const docSnap = await getDoc(docRef);

             if (docSnap.exists()) {
                const data = docSnap.data();
                if (data.path && isMounted) setUserPath(data.path.trim());
                if (data.name && isMounted) setDynamicTitle(data.name.trim());
                if (data.id && isMounted) {
                   setBaseControllerId(data.id.replace("preset_", "").trim());
                }
                controllerFound = true;
             } else {
                const controllersQuery = query(
                  collection(db, "users", uName, "projects", targetDocId, "controller"),
                  where("path", "==", controllerId)
                );
                const querySnap = await getDocs(controllersQuery);
                if (!querySnap.empty) {
                   const data = querySnap.docs[0].data();
                   if (data.path && isMounted) setUserPath(data.path.trim());
                   if (data.name && isMounted) setDynamicTitle(data.name.trim());
                   if (data.id && isMounted) {
                      setBaseControllerId(data.id.replace("preset_", "").trim());
                   }
                   controllerFound = true;
                }
             }
          } else {
             const controllerCollRef = collection(db, "users", uName, "projects", targetDocId, "controller");
             const snapshot = await getDocs(controllerCollRef);
             let foundPath = "";
             let foundName = "";
             let foundId = "";
             snapshot.forEach((docSnap: any) => {
               const data = docSnap.data();
               const nameLower = (data.name || "").toLowerCase();
               const pathLower = (data.path || "").toLowerCase();
               const idVal = (data.id || "").toLowerCase();
               if (idVal === "products" || idVal.includes("product") || nameLower.includes("product") || pathLower.includes("product")) {
                 if (data.path) foundPath = data.path.trim();
                 if (data.name) foundName = data.name.trim();
                 if (data.id) foundId = data.id.replace("preset_", "").trim();
               }
             });
             if (foundPath) {
               if (isMounted) {
                 setUserPath(foundPath);
                 setDynamicTitle(foundName);
                 setBaseControllerId(foundId);
               }
               controllerFound = true;
             }
          }

          if (!controllerFound && isMounted) {
             router.replace(`/projects/${rawProjectId}/add-controller`);
             return;
          }
        } catch (err) {
          console.error("Error fetching project data:", err);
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
      unsubscribe();
      if (unsubController) unsubController();
    };
  }, [rawProjectId, router, controllerId, collectionPath, controllerName]);

  // Step 2: Subscribe to real products data from both userDb and Bengal Admin central project database docs path
  useEffect(() => {
    if (!userPath || !currentUsername) return;
    setDataLoading(true);
    setHasLoadedOnce(false);
    setFetchError("");

    let liveProducts: ProductDataRow[] = [];
    let adminDbProducts: ProductDataRow[] = [];
    let liveLoaded = false;
    let adminLoaded = false;

    const updateCombinedData = () => {
      const map = new Map<string, ProductDataRow>();
      liveProducts.forEach((p) => {
        if (!deletedProductIdsRef.current.has(p.id)) {
          map.set(p.id, { ...p });
        }
      });
      adminDbProducts.forEach((p) => {
        if (!deletedProductIdsRef.current.has(p.id)) {
          const existing = map.get(p.id);
          if (existing) {
            map.set(p.id, { ...existing, ...p });
          } else {
            map.set(p.id, { ...p });
          }
        }
      });
      const combined = Array.from(map.values());

      if (!isInitialStockLoadRef.current && prevProductsRef.current.size > 0) {
        combined.forEach((newItem) => {
          if (!prevProductsRef.current.has(newItem.id)) {
            triggerProductEventNotification("added", newItem);
          } else {
            const oldItem = prevProductsRef.current.get(newItem.id);
            const changed = getChangedLabels(oldItem, newItem);
            if (changed.length > 0) {
              triggerProductEventNotification("modified", newItem, changed);
            }
          }
        });

        prevProductsRef.current.forEach((oldItem, oldId) => {
          if (!map.has(oldId) && !deletedProductIdsRef.current.has(oldId)) {
            triggerProductEventNotification("deleted", oldItem);
          }
        });
      }

      prevProductsRef.current = new Map(combined.map((p) => [p.id, { ...p }]));
      isInitialStockLoadRef.current = false;
      setProductsList(combined);

      if ((liveLoaded && adminLoaded) || combined.length > 0) {
        setDataLoading(false);
        setHasLoadedOnce(true);
      }
    };

    let unsubLive: (() => void) = () => {};
    if (userDb) {
      unsubLive = subscribeToProductData(
        userPath,
        (data) => {
          liveProducts = data;
          liveLoaded = true;
          updateCombinedData();
        },
        (err) => {
          console.warn("Live userDb subscription warning:", err);
          setFetchError(formatFirestoreError(err, "Failed to fetch product data."));
          liveLoaded = true;
          updateCombinedData();
        },
        {},
        userDb
      );
    } else {
      liveLoaded = true;
    }

    const docIdToUse = actualProjectId || rawProjectId;
    const adminDocsRef = collection(db, "users", currentUsername, "projects", docIdToUse, "db_collections", userPath, "docs");
    const unsubAdmin = onSnapshot(
      adminDocsRef,
      (snapshot: any) => {
        adminDbProducts = snapshot.docs.map((d: any) => ({
          id: d.id,
          ...d.data(),
        }));
        adminLoaded = true;
        updateCombinedData();
      },
      (err: any) => {
        console.warn("Admin db docs subscription warning:", err);
        adminLoaded = true;
        updateCombinedData();
      }
    );

    return () => {
      unsubLive();
      unsubAdmin();
    };
  }, [userPath, userDb, currentUsername, rawProjectId, actualProjectId]);

  // Step 3: Monitor real-time product stock changes against low stock threshold with persistent DB timestamp & periodic timer
  useEffect(() => {
    if (productsList.length === 0) return;

    const checkStockAlerts = () => {
      const now = Date.now();

      productsList.forEach((prod) => {
        const qtyCheck = checkProductStockQtyCapability(prod);
        const threshCheck = checkProductLowStockThresholdCapability(prod);

        if (qtyCheck.hasQtyField && qtyCheck.detectedField && threshCheck.hasThresholdField && threshCheck.detectedField) {
          const qtyVal = Number(prod[qtyCheck.detectedField]);
          const threshVal = Number(prod[threshCheck.detectedField]);

          if (!isNaN(qtyVal) && !isNaN(threshVal) && qtyVal <= threshVal) {
            const intervalMinsRaw = Number(prod.alertInterval ?? prod.alert_interval ?? prod.alertRepeatMinutes);
            const intervalMins = !isNaN(intervalMinsRaw) && intervalMinsRaw > 0 ? intervalMinsRaw : 15;
            const intervalMillis = intervalMins * 60 * 1000;

            const dbLastAlert = prod.lastAlertSentAt ?? prod.last_alert_sent_at;
            let lastAlertTime: number | undefined = undefined;
            if (dbLastAlert !== undefined && dbLastAlert !== null) {
              lastAlertTime = Number(dbLastAlert);
            } else {
              lastAlertTime = lastAlertTimestampMapRef.current.get(prod.id);
            }

            const isIntervalPassed = !lastAlertTime || (now - lastAlertTime >= intervalMillis);

            if (isIntervalPassed) {
              lastAlertTimestampMapRef.current.set(prod.id, now);

              // Persist timestamp in Firestore so it stays accurate across page reloads
              const updateData = { lastAlertSentAt: now };
              if (userDb && userPath) {
                try {
                  const pathRef = resolveUserPathReference(userPath, userDb);
                  const docRef = pathRef.type === "collection" ? doc(pathRef.ref, prod.id) : doc(userDb, userPath, prod.id);
                  setDoc(docRef, updateData, { merge: true }).catch(() => {});
                } catch (e) {}
              }
              const docIdToUse = actualProjectId || rawProjectId;
              if (currentUsername && docIdToUse && userPath) {
                try {
                  const adminDocRef = doc(db, "users", currentUsername, "projects", docIdToUse, "db_collections", userPath, "docs", prod.id);
                  setDoc(adminDocRef, updateData, { merge: true }).catch(() => {});
                } catch (e) {}
              }

              const prodName = prod.name || prod.title || prod.productName || prod.label || "Product";
              const productsNotif = (projectData as any)?.notificationSettings?.products;
              const isPushEnabled = productsNotif ? productsNotif.stockStatusPushNotif === true : false;
              const isInAppEnabled = productsNotif ? productsNotif.stockStatusInAppNotif !== false : true;

              if (isInAppEnabled) {
                setRealtimeToastNotification({
                  id: prod.id + "_" + now,
                  productName: String(prodName),
                  currentQty: qtyVal,
                  thresholdVal: threshVal,
                });

                setTimeout(() => {
                  setRealtimeToastNotification(null);
                }, 3000);
              }

              if (isPushEnabled && typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
                try {
                  const notifTitle = `Bengal Admin • Low Stock Alert`;
                  const notifBody = `Product: ${prodName}\nCurrent Stock: ${qtyVal}\nThreshold: ${threshVal}`;
                  new Notification(notifTitle, {
                    body: notifBody,
                    icon: "/favicon.webp",
                    badge: "/favicon.webp",
                  });
                } catch (e) {
                  console.error("Error showing push notification:", e);
                }
              }
            }
          }
        }
      });
    };

    checkStockAlerts();
    const alertIntervalTimer = setInterval(checkStockAlerts, 5000); // Check every 5 seconds for fast accuracy

    return () => clearInterval(alertIntervalTimer);
  }, [productsList, userDb, userPath, currentUsername, rawProjectId, actualProjectId, projectData]);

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
    if (typeof val === "boolean") {
      return val ? "true" : "false";
    }
    if (typeof val === "object") {
      return JSON.stringify(val);
    }
    return String(val);
  };

  const dynamicColumns = useMemo(() => {
    const keys = new Set<string>();
    productsList.forEach((prod) => {
      Object.keys(prod).forEach((k) => {
        if (k !== "id") {
          keys.add(k);
        }
      });
    });
    const arr = Array.from(keys);
    const imageKeys = arr.filter((k) => /avatar|profile|photo|picture|icon|logo|image|thumbnail/i.test(k) && !isScreenshotField(k) && !isVideoField(k));
    const screenshotKeys = arr.filter((k) => isScreenshotField(k) || /screenshot|preview|mockup|gallery/i.test(k));
    const videoKeys = arr.filter((k) => isVideoField(k));
    const downloadKeys = arr.filter((k) => isDownloadLinkField(k));
    const titleKeys = arr.filter((k) => !imageKeys.includes(k) && !screenshotKeys.includes(k) && !videoKeys.includes(k) && !downloadKeys.includes(k) && /name|title|product|label/i.test(k));
    const priceKeys = arr.filter((k) => !imageKeys.includes(k) && !screenshotKeys.includes(k) && !videoKeys.includes(k) && !downloadKeys.includes(k) && !titleKeys.includes(k) && /price|cost|amount|rate/i.test(k));
    const otherKeys = arr.filter((k) => !imageKeys.includes(k) && !screenshotKeys.includes(k) && !videoKeys.includes(k) && !downloadKeys.includes(k) && !titleKeys.includes(k) && !priceKeys.includes(k));
    return [...imageKeys, ...screenshotKeys, ...videoKeys, ...downloadKeys, ...titleKeys, ...priceKeys, ...otherKeys];
  }, [productsList]);

  const formatColumnHeader = (key: string) => {
    const formatted = key.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase());
    const isDe = key.endsWith("De") || /De$/i.test(key);
    const isIn = key.endsWith("In") || /In$/i.test(key);

    if (isDe) {
      return (
        <span className="inline-flex items-center justify-center gap-1.5">
          <span>{formatted}</span>
          <TrendingDown className="w-3.5 h-3.5 text-amber-400 inline-block" />
        </span>
      );
    }
    if (isIn) {
      return (
        <span className="inline-flex items-center justify-center gap-1.5">
          <span>{formatted}</span>
          <TrendingUp className="w-3.5 h-3.5 text-emerald-400 inline-block" />
        </span>
      );
    }
    return formatted;
  };

  const getProductDisplayName = (prod: UserDataRow) => {
    return prod.name || prod.title || prod.productName || prod.label || "Product";
  };

  const isReady = hasLoadedOnce && !loading && !dataLoading;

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
      {/* Top Header */}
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
      <div ref={tableContainerRef} className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-6 space-y-6 shadow-xl relative">
        {fetchError && (
          <div className="p-4 rounded-md bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
        )}

        {productsList.length === 0 ? (
          !hasLoadedOnce || dataLoading ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-xs text-zinc-500 animate-pulse">Loading records...</p>
            </div>
          ) : (
            <div className="py-16 text-center space-y-3 border border-dashed border-zinc-800 rounded-md">
              <img
                src="/images/empty_data.gif"
                alt="No productsFound"
                className="w-28 h-28 sm:w-32 sm:h-32 mx-auto object-contain opacity-90 select-none pointer-events-none drop-shadow-md"
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                onDragStart={(e) => e.preventDefault()}
              />
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">No {controllerName ? controllerName.toLowerCase() : "products"} found</p>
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
                  {dynamicColumns.map((key) => (
                    <th key={key} className="py-3 px-4 border-r border-zinc-800 whitespace-nowrap text-center">
                      {formatColumnHeader(key)}
                    </th>
                  ))}
                  <th className="py-3 px-4 w-28 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 text-xs font-mono">
                {productsList.map((prodDoc, index) => {
                  const name = getProductDisplayName(prodDoc);

                  return (
                    <tr
                      key={prodDoc.id}
                      className="hover:bg-zinc-800/40 transition-colors"
                      style={{ backgroundColor: index % 2 === 0 ? "#0E0E10" : "#0B0B0D" }}
                    >
                      <td className="py-3.5 px-4 font-bold text-zinc-400 align-middle w-16 border-r border-zinc-800">
                        {index + 1}
                      </td>
                      {dynamicColumns.map((key) => {
                        const val = prodDoc[key];
                        let displayVal = formatCellValue(key, val);
                        const isPrice = /price|cost|amount|rate/i.test(key);
                        const isAuxiliaryPriceColumn = /status|de$|in$|badge|percentage|change/i.test(key);
                        const isMainPriceColumn = isPrice && !isAuxiliaryPriceColumn;

                        let priceBadgeNode: React.ReactNode = null;
                        if (isMainPriceColumn && val !== null && val !== undefined && displayVal !== "N/A" && displayVal !== "") {
                          const currKey = Object.keys(prodDoc).find((k) => /currency|curr|symbol/i.test(k));
                          const currVal = currKey ? prodDoc[currKey] : (prodDoc.currency || prodDoc.currencyCode);
                          if (currVal) {
                            const currencyItem = WORLD_CURRENCIES.find((c) => c.code === currVal || c.symbol === currVal);
                            const symbol = currencyItem ? currencyItem.symbol : currVal;
                            if (symbol && !String(val).startsWith(symbol)) {
                              displayVal = `${symbol}${val}`;
                            }
                          }

                          const statusKey = Object.keys(prodDoc).find((k) => k.toLowerCase() === `${key.toLowerCase()}status` || k.toLowerCase() === "pricestatus");
                          const priceStatus = statusKey ? prodDoc[statusKey] : prodDoc.priceStatus;

                          if (priceStatus !== "same") {
                            const badgeText = prodDoc.priceBadgeText;
                            const discPct = prodDoc.discountPercentage;
                            const incPct = prodDoc.increasePercentage;

                            if (badgeText) {
                              if (badgeText.includes("OFF") || (discPct && discPct > 0)) {
                                priceBadgeNode = (
                                  <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold font-mono bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shrink-0">
                                    {badgeText}
                                  </span>
                                );
                              } else if (badgeText.includes("UP") || (incPct && incPct > 0)) {
                                priceBadgeNode = (
                                  <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold font-mono bg-blue-500/20 text-blue-400 border border-blue-500/40 shrink-0">
                                    {badgeText}
                                  </span>
                                );
                              }
                            } else if (discPct && discPct > 0) {
                              priceBadgeNode = (
                                <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold font-mono bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shrink-0">
                                  {discPct}% OFF
                                </span>
                              );
                            } else if (incPct && incPct > 0) {
                              priceBadgeNode = (
                                <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold font-mono bg-blue-500/20 text-blue-400 border border-blue-500/40 shrink-0">
                                  +{incPct}% UP
                                </span>
                              );
                            }
                          }
                        }

                        const isPrimary = key === "name" || key === "title" || key === "productName" || key === "label";
                        const isDownloadField = isDownloadLinkField(key);
                        const isVideoCol = isVideoField(key);
                        const isScreenshotCol = !isVideoCol && (isScreenshotField(key) || /screenshot|preview|mockup|gallery/i.test(key));
                        const isAvatarField = !isVideoCol && !isScreenshotCol && /avatar|profile|photo|picture|icon|logo|image|thumbnail/i.test(key);

                        return (
                          <td
                            key={key}
                            className={`py-3.5 px-4 align-middle border-r border-zinc-800 whitespace-nowrap ${
                              isPrimary ? "font-bold text-white" : "text-zinc-300"
                            }`}
                            title={String(val ?? "")}
                          >
                            {isAvatarField && typeof val === "string" && (val.startsWith("http") || val.startsWith("data:") || val.startsWith("/")) ? (
                              <div className="flex justify-center">
                                {isVideoUrl(val) ? (
                                  <div
                                    className="w-10 h-10 rounded-full overflow-hidden border border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity relative group"
                                    title="Click to view full screen"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleViewPhoto(val, prodDoc);
                                    }}
                                  >
                                    <video
                                      src={val}
                                      autoPlay
                                      loop
                                      muted
                                      playsInline
                                      className="w-full h-full object-cover pointer-events-none"
                                    />
                                  </div>
                                ) : (
                                  <img
                                    src={val}
                                    alt={String(name || "Product")}
                                    className="w-10 h-10 rounded-full object-cover border border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleViewPhoto(val, prodDoc);
                                    }}
                                    title="Click to view full screen"
                                  />
                                )}
                              </div>
                            ) : isVideoCol && (typeof val === "string" && val.trim().length > 0) ? (
                              <div className="flex justify-center">
                                <VideoThumbnailCell
                                  src={val}
                                  onClick={() => handleWatchVideoClick(prodDoc, val)}
                                />
                              </div>
                            ) : isScreenshotCol && (typeof val === "string" && (val.startsWith("http") || val.startsWith("data:") || val.startsWith("/")) || Array.isArray(val)) ? (
                              <div className="flex justify-center items-center gap-1.5">
                                {Array.isArray(val) ? (
                                  val.slice(0, 3).map((imgUrl: any, imgIdx: number) => {
                                    const imgStr = typeof imgUrl === "string" ? imgUrl : (imgUrl?.url || imgUrl?.image || "");
                                    if (!imgStr) return null;
                                    return (
                                      <img
                                        key={imgIdx}
                                        src={imgStr}
                                        alt={`Screenshot ${imgIdx + 1}`}
                                        className="w-12 h-10 rounded object-cover border border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleViewPhoto(imgStr, prodDoc);
                                        }}
                                        title="Click to view full screen preview"
                                      />
                                    );
                                  })
                                ) : isVideoUrl(val) ? (
                                  <div
                                    className="w-12 h-10 rounded object-cover border border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity relative group overflow-hidden"
                                    title="Click to view full screen preview"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleViewPhoto(val, prodDoc);
                                    }}
                                  >
                                    <video
                                      src={val}
                                      autoPlay
                                      loop
                                      muted
                                      playsInline
                                      className="w-full h-full object-cover pointer-events-none"
                                    />
                                  </div>
                                ) : (
                                  <img
                                    src={val}
                                    alt={String(name || "Screenshot")}
                                    className="w-12 h-10 rounded object-cover border border-zinc-700 shadow-md cursor-pointer hover:opacity-90 transition-opacity"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleViewPhoto(val, prodDoc);
                                    }}
                                    title="Click to view full screen preview"
                                  />
                                )}
                              </div>
                            ) : isDownloadField ? (
                              <div className="flex justify-center">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (val && typeof val === "string" && (val.startsWith("http") || val.startsWith("/"))) {
                                      window.open(val, "_blank");
                                    } else {
                                      alert(val ? `Download value: ${val}` : "No download link provided.");
                                    }
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-xs font-sans font-semibold transition-colors shadow-sm cursor-pointer"
                                  title={val ? `Download from ${val}` : "Download"}
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download</span>
                                </button>
                              </div>
                            ) : isMainPriceColumn ? (
                              <div className="flex items-center justify-center">
                                <span>{displayVal}</span>
                                {priceBadgeNode}
                              </div>
                            ) : (
                              displayVal
                            )}
                          </td>
                        );
                      })}
                      <td className="py-3.5 px-4 align-middle text-center relative">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const rect = e.currentTarget.getBoundingClientRect();
                            if (activeDropdownProduct?.id === prodDoc.id) {
                              setAnimateDropdown(false);
                              setTimeout(() => {
                                setActiveDropdownProduct(null);
                                setDropdownCoords(null);
                              }, 200);
                            } else {
                              const menuHeight = 260;
                              const menuWidth = 240; // w-60
                              const willOverflowDown = rect.bottom + 6 + menuHeight > window.innerHeight - 16;
                              const topPos = willOverflowDown ? rect.top - menuHeight - 6 : rect.bottom + 6;
                              const leftPos = Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 16);

                              setDropdownAlign(willOverflowDown ? "up" : "down");
                              setDropdownCoords({
                                top: topPos,
                                left: Math.max(16, leftPos),
                              });
                              setActiveDropdownProduct(prodDoc);
                              requestAnimationFrame(() => setAnimateDropdown(true));
                            }
                          }}
                          className="px-3 py-1.5 rounded-md bg-zinc-900/80 border border-zinc-800 hover:border-zinc-600 hover:bg-zinc-800 text-zinc-200 hover:text-white text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 justify-center shadow-sm group more-btn"
                        >
                          <MoreHorizontal className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" />
                          <span>More</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Action Dropdown Menu */}
      {activeDropdownProduct && dropdownCoords && (
        <div
          className={`fixed z-50 w-60 bg-zinc-900 border border-zinc-800 rounded-lg shadow-2xl py-1 text-left font-sans transform transition-[opacity,transform] duration-200 ease-out ${
            dropdownAlign === "up" ? "origin-bottom" : "origin-top"
          } ${
            animateDropdown ? "opacity-100 scale-100 translate-y-0" : `opacity-0 scale-95 ${dropdownAlign === "up" ? "translate-y-1" : "-translate-y-1"} pointer-events-none`
          }`}
          style={{ top: `${dropdownCoords.top}px`, left: `${dropdownCoords.left}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const p = activeDropdownProduct;
              setTimeout(() => {
                setActiveDropdownProduct(null);
                setDropdownCoords(null);
                handleViewProductClick(p);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 flex items-center gap-2 transition-colors cursor-pointer group"
          >
            <Eye className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" />
            <span>View Product</span>
          </button>
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const p = activeDropdownProduct;
              setTimeout(() => {
                setActiveDropdownProduct(null);
                setDropdownCoords(null);
                handleEditProductClick(p);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 flex items-center gap-2 transition-colors cursor-pointer group border-t border-zinc-800"
          >
            <Edit3 className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" />
            <span>Edit Product</span>
          </button>
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const p = activeDropdownProduct;
              setTimeout(() => {
                setActiveDropdownProduct(null);
                setDropdownCoords(null);
                handleStockCheckClick(p);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 flex items-center gap-2 transition-colors cursor-pointer group border-t border-zinc-800"
          >
            <Package className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" />
            <span>Stock Status</span>
          </button>
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const p = activeDropdownProduct;
              setTimeout(() => {
                setActiveDropdownProduct(null);
                setDropdownCoords(null);
                handleStockQtyClick(p);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 flex items-center gap-2 transition-colors cursor-pointer group border-t border-zinc-800"
          >
            <Layers className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" />
            <span>Stock Quantity</span>
          </button>
          <div
            className="w-full px-3.5 py-2 text-xs text-zinc-400 hover:text-zinc-300 hover:bg-zinc-800/60 flex items-center justify-between transition-colors cursor-default group border-t border-zinc-800 select-none"
          >
            <div className="flex items-center gap-2 whitespace-nowrap">
              <AlertTriangle className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-400 transition-colors" />
              <span>Low Stock Alert</span>
            </div>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-amber-400 border border-zinc-700 whitespace-nowrap">Coming Soon</span>
          </div>
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const p = activeDropdownProduct;
              setTimeout(() => {
                setActiveDropdownProduct(null);
                setDropdownCoords(null);
                handleAdjustPriceClick(p);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 flex items-center gap-2 transition-colors cursor-pointer group border-t border-zinc-800"
          >
            <TrendingUp className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" />
            <span>Price Management</span>
          </button>
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const p = activeDropdownProduct;
              setTimeout(() => {
                setActiveDropdownProduct(null);
                setDropdownCoords(null);
                handleDeleteProductClick(p);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-red-400 hover:text-red-300 hover:bg-zinc-800 flex items-center gap-2 transition-colors cursor-pointer group border-t border-zinc-800"
          >
            <Trash2 className="w-3.5 h-3.5 text-red-400 group-hover:text-red-300 transition-colors" />
            <span>Delete Product</span>
          </button>
        </div>
      )}

      {/* View Product Details Modal */}
      <ViewProductModal
        isOpen={isViewModalOpen}
        onClose={handleCloseView}
        product={selectedViewProduct}
        allColumns={dynamicColumns}
        onViewPhoto={handleViewPhoto}
        onWatchVideo={handleWatchVideoClick}
      />

      {/* Edit Product Modal */}
      <EditProductModal
        isOpen={isEditModalOpen}
        onClose={handleCloseEdit}
        product={selectedEditProduct}
        productPath={userPath}
        onUpdated={handleProductUpdated}
        userDb={userDb}
        currentUsername={currentUsername}
        rawProjectId={actualProjectId || rawProjectId}
        allColumns={dynamicColumns}
        onViewPhoto={handleViewPhoto}
      />

      {/* Delete Product Modal */}
      <DeleteProductModal
        isOpen={isDeleteModalOpen}
        onClose={handleCloseDelete}
        product={selectedDeleteProduct}
        productPath={userPath}
        onDeleted={handleProductDeleted}
        userDb={userDb}
        currentUsername={currentUsername}
        rawProjectId={actualProjectId || rawProjectId}
        onViewPhoto={handleViewPhoto}
      />

      {/* Stock Status Modal */}
      <StockStatusModal
        isOpen={isStockModalOpen}
        onClose={handleCloseStock}
        product={selectedStockProduct}
        productPath={userPath}
        onUpdated={handleProductUpdated}
        userDb={userDb}
        currentUsername={currentUsername}
        rawProjectId={actualProjectId || rawProjectId}
        onViewPhoto={handleViewPhoto}
      />

      {/* Stock Quantity Modal */}
      <StockQuantityModal
        isOpen={isStockQtyModalOpen}
        onClose={handleCloseStockQty}
        product={selectedStockQtyProduct}
        productPath={userPath}
        onUpdated={handleProductUpdated}
        userDb={userDb}
        currentUsername={currentUsername}
        rawProjectId={actualProjectId || rawProjectId}
        onViewPhoto={handleViewPhoto}
      />

      {/* Low Stock Alert Threshold Modal */}
      <LowStockThresholdModal
        isOpen={isLowStockThresholdModalOpen}
        onClose={handleCloseLowStockThreshold}
        product={selectedLowStockProduct}
        productPath={userPath}
        onUpdated={handleProductUpdated}
        userDb={userDb}
        currentUsername={currentUsername}
        rawProjectId={actualProjectId || rawProjectId}
        onViewPhoto={handleViewPhoto}
      />

      {/* Adjust Price Modal */}
      <AdjustPriceModal
        isOpen={isPriceModalOpen}
        onClose={handleClosePrice}
        product={selectedPriceProduct}
        productPath={userPath}
        onUpdated={handleProductUpdated}
        userDb={userDb}
        currentUsername={currentUsername}
        rawProjectId={actualProjectId || rawProjectId}
        onViewPhoto={handleViewPhoto}
      />

      {/* Real-time Product Event Alert Toast Notification */}
      {realtimeToastNotification && (
        <div className={`fixed bottom-5 right-5 z-[99999] max-w-sm w-full bg-zinc-900 border ${
          realtimeToastNotification.isDeletion ? "border-red-500/60" : "border-blue-500/60"
        } text-white rounded-xl p-4 shadow-2xl shadow-black/95 flex items-start gap-3 transition-all duration-300 ease-out transform animate-in fade-in slide-in-from-bottom-5`}>
          <div className={`p-2 rounded-lg ${
            realtimeToastNotification.isDeletion ? "bg-red-500/20 text-red-400" : "bg-blue-500/20 text-blue-400"
          } shrink-0 mt-0.5`}>
            {realtimeToastNotification.isDeletion ? <Trash2 className="w-5 h-5" /> : <Package className="w-5 h-5" />}
          </div>
          <div className="flex-1 min-w-0 space-y-1">
            <h5 className={`text-xs font-bold ${
              realtimeToastNotification.isDeletion ? "text-red-300" : "text-blue-300"
            } tracking-wide uppercase`}>
              {realtimeToastNotification.actionText}
            </h5>
            <p className="text-xs text-zinc-200 leading-snug font-sans">
              Product <strong className="text-white">{realtimeToastNotification.productName}</strong>
              {realtimeToastNotification.detailsText ? ` (${realtimeToastNotification.detailsText})` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRealtimeToastNotification(null)}
            className="text-zinc-400 hover:text-white p-1 rounded-md hover:bg-zinc-800 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Full Screen Image/Video/Media Viewer Modal */}
      <ImageProfileIconView
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        photoURL={viewerPhotoUrl}
        user={viewerProductObj}
      />

      {/* Video Preview Modal */}
      {isVideoModalOpen && selectedVideoUrl && (
        <VideoProductView
          isOpen={isVideoModalOpen}
          onClose={handleCloseVideoModal}
          videoUrl={selectedVideoUrl}
          mediaUrl={selectedVideoUrl}
          user={selectedVideoProduct}
        />
      )}
    </div>
  );
}

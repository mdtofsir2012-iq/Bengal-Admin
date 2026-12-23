"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle, MoreHorizontal, Eye, Edit3, Trash2, Copy, Power, Layers, ExternalLink, PlayCircle, Check, X, MonitorPlay, Plus, Download, Clock } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, collection, setDoc, deleteDoc, query, where, getDocs, onSnapshot } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";
import {
  subscribeToBannerData,
  BannerDataRow,
  formatFirestoreError,
  resolveBannerPathReference,
  checkBannerStatusCapability,
  detectImageUrl,
  findHeaderBannerImage,
  isBannerImageField,
  isBannerLinkField,
  detectBannerLink,
  isValidImageUrl,
  isVideoUrl,
  isBannerAutoDeleteField,
  parseAutoDeleteExpiry,
  formatRemainingTime,
  getBannerLinkCategoryById,
} from "@/lib/controllers/banners";
import { getOrInitUserFirebaseApp } from "@/lib/userDatabaseSdk";
import ProjectNotFound from "@/components/dashboard/projects/ProjectNotFound";
import ImageProfileIconView from "@/components/dashboard/media_kits/ImageView";
import ViewBannerModal from "./ViewBannerModal";
import EditBannerModal from "./EditBannerModal";
import DeleteBannerModal from "./DeleteBannerModal";
import ToggleBannerStatusModal from "./ToggleBannerStatusModal";
import PreviewBannerModal from "./PreviewBannerModal";
import AddBannerModal from "./AddBannerModal";
import DeleteAllBannersModal from "./DeleteAllBannersModal";

interface BannersScreenProps {
  controllerId?: string;
  controllerName?: string;
  collectionPath?: string;
}

export default function BannersScreen({
  controllerId = "banners",
  controllerName = "Banners",
  collectionPath = "banners",
}: BannersScreenProps) {
  const router = useRouter();
  const { setIsLoading } = useLoading();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "demo_project";

  const [loading, setLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [projectNotFound, setProjectNotFound] = useState(false);
  const [projectData, setProjectData] = useState<{ projectName?: string; projectId?: string; apiKey?: string; authDomain?: string; storageBucket?: string; messagingSenderId?: string; appId?: string }>({});
  const [userDb, setUserDb] = useState<any>(null);
  const [currentUsername, setCurrentUsername] = useState<string>("user");
  const [bannerPath, setBannerPath] = useState(collectionPath || controllerId || "banners");
  const [actualProjectId, setActualProjectId] = useState<string>("");
  const [baseControllerId, setBaseControllerId] = useState<string>(controllerId || "banners");
  const [dynamicTitle, setDynamicTitle] = useState(controllerName || "Banners");
  const [bannersList, setBannersList] = useState<BannerDataRow[]>([]);
  const [fetchError, setFetchError] = useState("");
  const [nowTick, setNowTick] = useState(Date.now());

  // Live timer to update remaining auto-delete countdown every second
  useEffect(() => {
    const timer = setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewerPhotoUrl, setViewerPhotoUrl] = useState<string | null>(null);
  const [viewerBannerObj, setViewerBannerObj] = useState<BannerDataRow | null>(null);

  const [activeLinkMenu, setActiveLinkMenu] = useState<{
    url: string;
    coords: { top: number; left: number };
    bannerDoc?: BannerDataRow;
  } | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  const handleViewPhoto = (url: string, bannerObj?: BannerDataRow | null) => {
    setViewerPhotoUrl(url);
    setViewerBannerObj(bannerObj || null);
    setIsViewerOpen(true);
  };

  const handleLinkClick = (e: React.MouseEvent, url: string, bannerDoc?: BannerDataRow) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setActiveLinkMenu({
      url,
      coords: {
        top: rect.bottom + 6,
        left: rect.left,
      },
      bannerDoc,
    });
    setLinkCopied(false);
  };

  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedViewBanner, setSelectedViewBanner] = useState<BannerDataRow | null>(null);

  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [selectedPreviewBanner, setSelectedPreviewBanner] = useState<BannerDataRow | null>(null);

  const handleOpenPreviewModal = (banner: BannerDataRow) => {
    setSelectedPreviewBanner(banner);
    setIsPreviewModalOpen(true);
  };

  const handleClosePreviewModal = () => {
    setIsPreviewModalOpen(false);
  };

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedEditBanner, setSelectedEditBanner] = useState<BannerDataRow | null>(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedDeleteBanner, setSelectedDeleteBanner] = useState<BannerDataRow | null>(null);

  const [activeDropdownBanner, setActiveDropdownBanner] = useState<BannerDataRow | null>(null);
  const [dropdownCoords, setDropdownCoords] = useState<{ top: number; left: number } | null>(null);
  const [animateDropdown, setAnimateDropdown] = useState(false);

  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
  const [headerMenuCoords, setHeaderMenuCoords] = useState<{ top: number; left: number } | null>(null);
  const [animateHeaderMenu, setAnimateHeaderMenu] = useState(false);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDeleteAllModalOpen, setIsDeleteAllModalOpen] = useState(false);

  const handleOpenAddModal = () => {
    setIsAddModalOpen(true);
  };

  const handleCloseAddModal = () => {
    setIsAddModalOpen(false);
  };

  const handleBannerAdded = (newBanner: BannerDataRow) => {
    setBannersList((prev) => {
      if (prev.some((b) => b.id === newBanner.id)) {
        return prev.map((b) => (b.id === newBanner.id ? { ...b, ...newBanner } : b));
      }
      return [newBanner, ...prev];
    });
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.closest(".more-dropdown-menu") ||
        target.closest(".more-btn") ||
        target.closest(".link-menu-popup") ||
        target.closest(".header-more-menu") ||
        target.closest(".header-more-btn")
      ) {
        return;
      }
      setAnimateDropdown(false);
      setAnimateHeaderMenu(false);
      setTimeout(() => {
        setActiveDropdownBanner(null);
        setDropdownCoords(null);
        setIsHeaderMenuOpen(false);
        setHeaderMenuCoords(null);
      }, 200);
      setActiveLinkMenu(null);
    };
    if (activeDropdownBanner || activeLinkMenu || isHeaderMenuOpen) {
      document.addEventListener("click", handleClickOutside);
      return () => document.removeEventListener("click", handleClickOutside);
    }
  }, [activeDropdownBanner, activeLinkMenu, isHeaderMenuOpen]);

  const handleOpenViewModal = (banner: BannerDataRow) => {
    setSelectedViewBanner(banner);
    setIsViewModalOpen(true);
  };

  const handleCloseViewModal = () => {
    setIsViewModalOpen(false);
    setSelectedViewBanner(null);
  };

  const handleOpenEditModal = (banner: BannerDataRow) => {
    setSelectedEditBanner(banner);
    setIsEditModalOpen(true);
  };

  const handleCloseEditModal = () => {
    setIsEditModalOpen(false);
    setSelectedEditBanner(null);
  };

  const handleOpenDeleteModal = (banner: BannerDataRow) => {
    setSelectedDeleteBanner(banner);
    setIsDeleteModalOpen(true);
  };

  const handleCloseDeleteModal = () => {
    setIsDeleteModalOpen(false);
    setSelectedDeleteBanner(null);
  };

  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [selectedStatusBanner, setSelectedStatusBanner] = useState<BannerDataRow | null>(null);

  const handleOpenStatusModal = (banner: BannerDataRow) => {
    setSelectedStatusBanner(banner);
    setIsStatusModalOpen(true);
  };

  const handleCloseStatusModal = () => {
    setIsStatusModalOpen(false);
    setSelectedStatusBanner(null);
  };

  const handleBannerUpdated = (updatedBanner: BannerDataRow) => {
    setBannersList((prev) =>
      prev.map((b) => (b.id === updatedBanner.id ? { ...b, ...updatedBanner } : b))
    );
  };

  const handleBannerDeleted = (bannerId: string) => {
    setBannersList((prev) => prev.filter((b) => b.id !== bannerId));
  };

  const handleDuplicateBanner = async (banner: BannerDataRow) => {
    try {
      const duplicatedData = { ...banner };
      delete duplicatedData.id;
      delete duplicatedData._id;
      delete duplicatedData.__v;

      // Find the active string name field
      const nameKey =
        Object.keys(duplicatedData).find(
          (k) =>
            /^(name|bannerName|title|bannerTitle|heading|label)$/i.test(k) &&
            typeof duplicatedData[k] === "string" &&
            duplicatedData[k].trim() !== ""
        ) ||
        Object.keys(duplicatedData).find((k) => /name|title|heading|label/i.test(k)) ||
        "name";

      const currentName = String(duplicatedData[nameKey] || "Banner").trim();
      const baseName = currentName.replace(/\s*Copy(\s*\(\d+\))?$/i, "").trim() || "Banner";

      let newName = `${baseName} Copy`;
      let counter = 2;
      while (
        bannersList.some(
          (b) =>
            String(b[nameKey] || b.name || b.id || "").toLowerCase() === newName.toLowerCase()
        )
      ) {
        newName = `${baseName} Copy (${counter})`;
        counter++;
      }

      // Preserve exact keys of original document: update ONLY the existing name key
      duplicatedData[nameKey] = newName;

      // Generate sanitized document ID from new banner name
      const newDocId =
        newName.replace(/[^a-zA-Z0-9_\-\s]/g, "").trim().replace(/\s+/g, "_") || "banner_copy";

      let saved = false;

      if (userDb) {
        try {
          const pathRef = resolveBannerPathReference(bannerPath, userDb);
          const docRef =
            pathRef.type === "collection"
              ? doc(pathRef.ref, newDocId)
              : doc(userDb, bannerPath, newDocId);
          await setDoc(docRef, duplicatedData);
          saved = true;
        } catch (e) {
          console.warn("Duplicate in userDb warning:", e);
        }
      }

      if (!saved) {
        const defaultDocRef = doc(db, bannerPath, newDocId);
        await setDoc(defaultDocRef, duplicatedData);
      }

      setBannersList((prev) => {
        if (prev.some((b) => b.id === newDocId)) return prev;
        return [{ id: newDocId, ...duplicatedData }, ...prev];
      });
    } catch (err: any) {
      console.error("Error duplicating banner:", err);
      alert(formatFirestoreError(err, "Failed to duplicate banner."));
    }
  };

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

  useEffect(() => {
    setIsLoading(loading || (dataLoading && !hasLoadedOnce));
  }, [loading, dataLoading, hasLoadedOnce, setIsLoading]);

  // Step 1: Find project info and controller configuration
  useEffect(() => {
    let isMounted = true;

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
              setBannerPath(collectionPath);
              if (controllerName) setDynamicTitle(controllerName);
              if (controllerId) setBaseControllerId(controllerId.replace("preset_", "").trim());
            }
            controllerFound = true;
          } else if (controllerId) {
            const docRef = doc(db, "users", uName, "projects", targetDocId, "controller", controllerId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
              const data = docSnap.data();
              if (data.path && isMounted) setBannerPath(data.path.trim());
              if (data.name && isMounted) setDynamicTitle(data.name.trim());
              if (data.id && isMounted) setBaseControllerId(data.id.replace("preset_", "").trim());
              controllerFound = true;
            }
          }

          if (!controllerFound && isMounted) {
            setBannerPath(controllerId || "banners");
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
    };
  }, [rawProjectId, router, controllerId, collectionPath, controllerName]);

  // Step 2: Subscribe to real banner data from both userDb and Bengal Admin central project database
  useEffect(() => {
    if (!bannerPath || !currentUsername || !actualProjectId) return;
    setDataLoading(true);
    setHasLoadedOnce(false);
    setFetchError("");

    let liveBanners: BannerDataRow[] = [];
    let adminDbBanners: BannerDataRow[] = [];
    let liveLoaded = false;
    let adminLoaded = false;

    const updateCombinedData = () => {
      const map = new Map<string, BannerDataRow>();
      liveBanners.forEach((b) => map.set(b.id, { ...b }));
      adminDbBanners.forEach((b) => {
        const existing = map.get(b.id);
        if (existing) {
          map.set(b.id, { ...existing, ...b });
        } else {
          map.set(b.id, { ...b });
        }
      });
      setBannersList(Array.from(map.values()));
      if ((liveLoaded && adminLoaded) || Array.from(map.values()).length > 0) {
        setDataLoading(false);
        setHasLoadedOnce(true);
      }
    };

    let unsubLive: (() => void) = () => {};
    if (userDb) {
      unsubLive = subscribeToBannerData(
        bannerPath,
        (data) => {
          liveBanners = data;
          liveLoaded = true;
          updateCombinedData();
        },
        (err) => {
          console.warn("Live userDb banner subscription notice:", err);
          setFetchError(formatFirestoreError(err, "Failed to fetch banner data."));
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
    const adminDocsRef = collection(db, "users", currentUsername, "projects", docIdToUse, "db_collections", bannerPath, "docs");
    const unsubAdmin = onSnapshot(
      adminDocsRef,
      (snapshot: any) => {
        adminDbBanners = snapshot.docs.map((d: any) => ({
          id: d.id,
          ...d.data(),
        }));
        adminLoaded = true;
        updateCombinedData();
      },
      (err: any) => {
        console.warn("Admin db docs banner subscription notice:", err);
        adminLoaded = true;
        updateCombinedData();
      }
    );

    return () => {
      unsubLive();
      unsubAdmin();
    };
  }, [bannerPath, userDb, currentUsername, rawProjectId, actualProjectId]);

  const dynamicColumns = useMemo(() => {
    const keys = new Set<string>();
    bannersList.forEach((banner) => {
      Object.keys(banner).forEach((k) => {
        if (k !== "id") {
          keys.add(k);
        }
      });
    });
    const arr = Array.from(keys);
    const excludeKeys = ["linkbuttontext", "link_button_text", "buttontext", "button_text"];
    const filteredArr = arr.filter((k) => !excludeKeys.includes(k.toLowerCase()) && !/buttontext|button_text/i.test(k));

    const imageKeys = filteredArr.filter((k) => isBannerImageField(k));
    const titleKeys = filteredArr.filter((k) => !imageKeys.includes(k) && /name|title|banner|label|heading/i.test(k));
    const linkKeys = filteredArr.filter((k) => !imageKeys.includes(k) && !titleKeys.includes(k) && isBannerLinkField(k));
    const otherKeys = filteredArr.filter(
      (k) =>
        !imageKeys.includes(k) &&
        !titleKeys.includes(k) &&
        !linkKeys.includes(k)
    );
    return [...imageKeys, ...titleKeys, ...linkKeys, ...otherKeys];
  }, [bannersList]);

  const formatColumnHeader = (key: string) => {
    if (key === "linkTriggerType" || key === "link_trigger_type") return "Link Trigger";
    if (key === "linkCategory" || key === "link_category") return "Link Category";
    return key.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase());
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
      if (typeof val === "number") {
        const d = new Date(val < 10000000000 ? val * 1000 : val);
        if (!isNaN(d.getTime())) {
          return d.toLocaleString();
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

  const isImageUrl = (val: any) => {
    return Boolean(detectImageUrl(val));
  };

  const renderCellContent = (key: string, val: any, bannerDoc?: BannerDataRow) => {
    if (val === null || val === undefined || val === "") return <span className="text-zinc-400 font-mono">N/A</span>;

    // LINK CATEGORY FIELD
    if (key === "linkCategory" || key === "link_category") {
      const catObj = getBannerLinkCategoryById(String(val));
      const label = catObj ? catObj.name : String(val);
      return <span className="text-zinc-300 font-mono">{label}</span>;
    }

    // LINK TRIGGER TYPE FIELD (Combines Trigger Mode + CTA Button Text into ONE single column)
    if (key === "linkTriggerType" || key === "link_trigger_type") {
      const trigVal = String(val).toLowerCase();
      const btnText = bannerDoc?.linkButtonText || bannerDoc?.link_button_text || "";
      const linkUrl = detectBannerLink(bannerDoc);

      if (trigVal === "button_only") {
        if (linkUrl) {
          return (
            <button
              type="button"
              onClick={(e) => handleLinkClick(e, linkUrl, bannerDoc)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-xs font-sans font-semibold transition-colors shadow-sm cursor-pointer"
              title="Click for options (Open, Open in Player, Copy Link)"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>CTA Button</span>
              {btnText ? <span className="font-bold">("{btnText}")</span> : null}
            </button>
          );
        }
        return (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 text-white text-xs font-sans font-semibold shadow-sm">
            <span>CTA Button</span>
            {btnText ? <span className="font-bold">("{btnText}")</span> : null}
          </div>
        );
      }

      if (linkUrl) {
        return (
          <button
            type="button"
            onClick={(e) => handleLinkClick(e, linkUrl, bannerDoc)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-sans font-semibold transition-colors shadow-sm cursor-pointer border border-zinc-700"
            title="Click for options (Open, Open in Player, Copy Link)"
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
            <span>Entire Banner</span>
          </button>
        );
      }

      return (
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-800 text-zinc-300 text-xs font-sans font-semibold shadow-sm">
          Entire Banner
        </div>
      );
    }

    // Check if key is date/time/created/updated/at or if val is Date/Timestamp/ISO string
    if (!isBannerAutoDeleteField(key)) {
      const isDateObj =
        val instanceof Date ||
        (typeof val === "object" && typeof val.toDate === "function") ||
        (typeof val === "object" && val !== null && (val.seconds !== undefined || val._seconds !== undefined));

      if (isDateObj) {
        return <span className="text-zinc-400 font-mono">{formatDate(val)}</span>;
      }

      if (typeof val === "string") {
        if ((val.includes("T") && val.includes("Z")) || (/^\d{4}-\d{2}-\d{2}/.test(val) && !isNaN(Date.parse(val)))) {
          const parsed = new Date(val);
          if (!isNaN(parsed.getTime())) {
            return <span className="text-zinc-400 font-mono">{parsed.toLocaleString()}</span>;
          }
        }
      }

      const lowerKey = key.toLowerCase();
      if (
        lowerKey.includes("date") ||
        lowerKey.includes("time") ||
        lowerKey.includes("at") ||
        lowerKey.includes("created") ||
        lowerKey.includes("updated") ||
        lowerKey.includes("timestamp")
      ) {
        return <span className="text-zinc-400 font-mono">{formatDate(val)}</span>;
      }
    }

    if (typeof val === "boolean") {
      return val ? (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">true</span>
      ) : (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-zinc-800 text-zinc-400 border border-zinc-700">false</span>
      );
    }

    // AUTO DELETE FIELD: Render live remaining countdown badge and handle automatic deletion
    if (isBannerAutoDeleteField(key) && val !== null && val !== undefined && val !== "") {
      const expiryMs = parseAutoDeleteExpiry(val, bannerDoc?.createdAt);
      if (expiryMs) {
        const { text, isExpired } = formatRemainingTime(expiryMs);

        if (isExpired) {
          // Auto-delete expired banner from Firestore
          if (bannerDoc && bannerDoc.id) {
            handleBannerDeleted(bannerDoc.id);
            if (userDb) {
              const pathRef = resolveBannerPathReference(bannerPath, userDb);
              const docRef = pathRef.type === "collection" ? doc(pathRef.ref, bannerDoc.id) : doc(userDb, bannerPath, bannerDoc.id);
              deleteDoc(docRef).catch((e) => console.warn("Auto delete error:", e));
            } else {
              const defaultRef = doc(db, bannerPath, bannerDoc.id);
              deleteDoc(defaultRef).catch((e) => console.warn("Auto delete error:", e));
            }
          }
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-500/10 text-red-400 border border-red-500/20 text-xs font-mono font-semibold">
              Expired (Deleting...)
            </span>
          );
        }

        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-mono font-semibold">
            <Clock className="w-3.5 h-3.5 shrink-0 animate-pulse text-amber-400" />
            <span>{text}</span>
          </span>
        );
      }
    }



    // 1. LINK FIELD (Priority 1: Banner link fields ALWAYS render as link button with popup options - Open, Copy Link, Open in Player - NEVER as image preview)
    const isLink = isBannerLinkField(key);
    if (isLink && typeof val === "string" && val.trim()) {
      const cleanUrl = val.trim();
      const displayLinkText = cleanUrl.length > 22 ? cleanUrl.slice(0, 19) + "..." : cleanUrl;
      return (
        <button
          type="button"
          onClick={(e) => handleLinkClick(e, cleanUrl, bannerDoc)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-xs font-sans font-semibold transition-colors shadow-sm cursor-pointer max-w-[180px]"
          title="Click for options (Open, Open in Player, Copy Link)"
        >
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{displayLinkText}</span>
        </button>
      );
    }

    // 2A. VIDEO FIELD: Render video thumbnail preview playing continuously
    if (typeof val === "string" && isVideoUrl(val)) {
      return (
        <div className="flex items-center">
          <div
            className="w-12 h-10 rounded overflow-hidden border border-zinc-700 bg-zinc-950 cursor-pointer shrink-0 shadow-md"
            onClick={(e) => {
              e.stopPropagation();
              handleViewPhoto(val, bannerDoc);
            }}
            title="Click to view video full screen"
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
        </div>
      );
    }

    // 2B. IMAGE FIELD: Render image preview thumbnail ONLY for non-download/non-link image fields or URLs
    if (typeof val === "string" && isImageUrl(val)) {
      return (
        <div className="flex items-center">
          <img
            src={val}
            alt={key}
            className="w-12 h-10 object-cover rounded border border-zinc-700 bg-zinc-950 shrink-0 cursor-pointer hover:opacity-90 hover:border-zinc-500 transition-all shadow-md"
            onClick={(e) => {
              e.stopPropagation();
              handleViewPhoto(val, bannerDoc);
            }}
            title="Click to view full screen"
          />
        </div>
      );
    }

    // 3. FALLBACK GENERAL URL (String starting with http)
    if (typeof val === "string" && /^https?:\/\/.+/i.test(val.trim())) {
      const cleanUrl = val.trim();
      const displayLinkText = cleanUrl.length > 22 ? cleanUrl.slice(0, 19) + "..." : cleanUrl;
      return (
        <button
          type="button"
          onClick={(e) => handleLinkClick(e, cleanUrl, bannerDoc)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-xs font-sans font-semibold transition-colors shadow-sm cursor-pointer max-w-[180px]"
          title="Click for options (Open, Open in Player, Copy Link)"
        >
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{displayLinkText}</span>
        </button>
      );
    }
    if (typeof val === "object") {
      return <span className="text-zinc-400 font-mono text-[11px]">{JSON.stringify(val)}</span>;
    }
    return <span className="text-zinc-300 font-mono">{String(val)}</span>;
  };

  const isReady = hasLoadedOnce && !loading && !dataLoading;

  if (!isReady) {
    return (
      <div className="space-y-8 pb-12 animate-pulse">
        {/* Top Header Skeleton */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
          <div className="space-y-2">
            <div className="w-48 h-8 bg-zinc-800/80 rounded-md"></div>
            <div className="w-32 h-3 bg-zinc-800/60 rounded-md"></div>
            <div className="w-64 h-4 bg-zinc-800/40 rounded-md"></div>
          </div>
        </div>

        {/* Data Table Skeleton */}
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
      <div className="border-b border-zinc-800 pb-6 space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {dynamicTitle}
          </h1>

          {/* Far Right 3-Dot More Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              if (isHeaderMenuOpen) {
                setAnimateHeaderMenu(false);
                setTimeout(() => {
                  setIsHeaderMenuOpen(false);
                  setHeaderMenuCoords(null);
                }, 200);
              } else {
                setHeaderMenuCoords({
                  top: rect.bottom + 6,
                  left: rect.right - 192,
                });
                setIsHeaderMenuOpen(true);
                requestAnimationFrame(() => setAnimateHeaderMenu(true));
              }
            }}
            className="header-more-btn px-3.5 py-2 rounded-md bg-zinc-900 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800 text-zinc-300 hover:text-white text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-sm group shrink-0"
            title="More Options"
          >
            <MoreHorizontal className="w-4 h-4 text-zinc-400 group-hover:text-white transition-colors" />
            <span>More</span>
          </button>
        </div>

        <p className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider">
          CONTROLLER ID: <span className="text-blue-400">{baseControllerId}</span>
        </p>
        <p className="text-xs text-zinc-400">
          Manage data for project <span className="text-zinc-200 font-mono">{projectData?.projectName || rawProjectId}</span>.
        </p>
      </div>

      {/* Main Data Container */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-6 space-y-6 shadow-xl">
        {fetchError && (
          <div className="p-4 rounded-md bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
        )}

        {bannersList.length === 0 ? (
          <div className="py-16 text-center space-y-3 border border-dashed border-zinc-800 rounded-md">
            <img
              src="/images/empty_data.gif"
              alt="No banners found"
              className="w-28 h-28 sm:w-32 sm:h-32 mx-auto object-contain opacity-90 select-none pointer-events-none drop-shadow-md"
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
            />
            <div className="space-y-1">
              <p className="text-sm font-bold text-white">
                No {dynamicTitle ? dynamicTitle.toLowerCase() : "banners"} found
              </p>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                No records found for this project yet.
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 text-xs font-semibold text-zinc-400 bg-zinc-950/60">
                  <th className="py-3 px-4 w-16 border-r border-zinc-800">SL</th>
                  {dynamicColumns.map((key) => (
                    <th key={key} className="py-3 px-4 border-r border-zinc-800 whitespace-nowrap">
                      {formatColumnHeader(key)}
                    </th>
                  ))}
                  <th className="py-3 px-4 w-28 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 text-xs">
                {bannersList.map((banner, index) => (
                  <tr
                    key={`${banner.id || "banner"}-${index}`}
                    className="hover:bg-zinc-800/40 transition-colors text-zinc-300"
                    style={{ backgroundColor: index % 2 === 0 ? "#0E0E10" : "#0B0B0D" }}
                  >
                    <td className="py-3 px-4 border-r border-zinc-800 text-zinc-500 font-mono">{index + 1}</td>
                    {dynamicColumns.map((key) => (
                      <td key={key} className="py-3 px-4 border-r border-zinc-800 whitespace-nowrap">
                        {renderCellContent(key, banner[key], banner)}
                      </td>
                    ))}
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          if (activeDropdownBanner?.id === banner.id) {
                            setAnimateDropdown(false);
                            setTimeout(() => {
                              setActiveDropdownBanner(null);
                              setDropdownCoords(null);
                            }, 200);
                          } else {
                            setDropdownCoords({
                              top: rect.bottom + 6,
                              left: rect.left - 20,
                            });
                            setActiveDropdownBanner(banner);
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Action Dropdown Menu */}
      {activeDropdownBanner && dropdownCoords && (
        <div
          className={`fixed z-50 w-40 bg-zinc-900 border border-zinc-800 rounded-lg shadow-2xl py-1 text-left font-sans transform transition-[opacity,transform] duration-200 ease-out origin-top more-dropdown-menu ${
            animateDropdown ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 -translate-y-1 pointer-events-none"
          }`}
          style={{ top: `${dropdownCoords.top}px`, left: `${dropdownCoords.left}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const b = activeDropdownBanner;
              setTimeout(() => {
                setActiveDropdownBanner(null);
                setDropdownCoords(null);
                handleOpenViewModal(b);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 hover:[&_svg]:text-white grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer text-left"
          >
            <Eye className="w-4 h-4 text-zinc-400 transition-colors" />
            <span className="truncate">View Details</span>
          </button>
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const b = activeDropdownBanner;
              setTimeout(() => {
                setActiveDropdownBanner(null);
                setDropdownCoords(null);
                handleOpenPreviewModal(b);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 hover:[&_svg]:text-white grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer border-t border-zinc-800 text-left"
          >
            <MonitorPlay className="w-4 h-4 text-zinc-400 transition-colors" />
            <span className="truncate">Preview</span>
          </button>
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const b = activeDropdownBanner;
              setTimeout(() => {
                setActiveDropdownBanner(null);
                setDropdownCoords(null);
                handleOpenEditModal(b);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 hover:[&_svg]:text-white grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer border-t border-zinc-800 text-left"
          >
            <Edit3 className="w-4 h-4 text-zinc-400 transition-colors" />
            <span className="truncate">Edit</span>
          </button>
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const b = activeDropdownBanner;
              setTimeout(() => {
                setActiveDropdownBanner(null);
                setDropdownCoords(null);
                handleDuplicateBanner(b);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 hover:[&_svg]:text-white grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer border-t border-zinc-800 text-left"
          >
            <Copy className="w-4 h-4 text-zinc-400 transition-colors" />
            <span className="truncate">Duplicate</span>
          </button>
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const b = activeDropdownBanner;
              setTimeout(() => {
                setActiveDropdownBanner(null);
                setDropdownCoords(null);
                handleOpenStatusModal(b);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 hover:[&_svg]:text-white grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer border-t border-zinc-800 text-left"
          >
            <Power className="w-4 h-4 text-zinc-400 transition-colors" />
            <span className="truncate">Toggle Status</span>
          </button>
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const b = activeDropdownBanner;
              setTimeout(() => {
                setActiveDropdownBanner(null);
                setDropdownCoords(null);
                handleOpenDeleteModal(b);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-red-400 hover:text-red-300 hover:bg-zinc-800 hover:[&_svg]:text-red-300 grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer border-t border-zinc-800 text-left group"
          >
            <Trash2 className="w-4 h-4 text-red-400 group-hover:text-red-300 transition-colors" />
            <span className="truncate">Delete</span>
          </button>
        </div>
      )}

      {/* Link Actions Floating Popup Menu */}
      {activeLinkMenu && (
        <div
          className="fixed z-50 w-52 bg-zinc-900 border border-zinc-700/80 rounded-lg shadow-2xl py-1 text-left font-sans animate-in fade-in zoom-in-95 duration-150 link-menu-popup"
          style={{ top: `${activeLinkMenu.coords.top}px`, left: `${activeLinkMenu.coords.left}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              const url = activeLinkMenu.url;
              const target = url.startsWith("/") || url.startsWith("http") ? url : `https://${url}`;
              window.open(target, "_blank", "noopener,noreferrer");
              setActiveLinkMenu(null);
            }}
            className="w-full px-3 py-2 text-xs text-zinc-200 hover:text-white hover:bg-zinc-800 hover:[&_svg]:text-white flex items-center gap-2.5 transition-colors cursor-pointer text-left font-medium"
          >
            <ExternalLink className="w-4 h-4 text-zinc-400 transition-colors" />
            <span className="truncate">Open</span>
          </button>

          {(isValidImageUrl(activeLinkMenu.url) || isVideoUrl(activeLinkMenu.url) || detectImageUrl(activeLinkMenu.url)) && (
            <button
              type="button"
              onClick={() => {
                const url = activeLinkMenu.url;
                const docObj = activeLinkMenu.bannerDoc;
                setActiveLinkMenu(null);
                handleViewPhoto(url, docObj);
              }}
              className="w-full px-3 py-2 text-xs text-zinc-200 hover:text-white hover:bg-zinc-800 hover:[&_svg]:text-white flex items-center gap-2.5 transition-colors cursor-pointer text-left border-t border-zinc-800 font-medium"
            >
              <PlayCircle className="w-4 h-4 text-zinc-400 transition-colors" />
              <span className="truncate">Open in Player</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(activeLinkMenu.url);
              setLinkCopied(true);
              setTimeout(() => {
                setLinkCopied(false);
                setActiveLinkMenu(null);
              }, 1200);
            }}
            className="w-full px-3 py-2 text-xs text-zinc-200 hover:text-white hover:bg-zinc-800 hover:[&_svg]:text-white flex items-center gap-2.5 transition-colors cursor-pointer text-left border-t border-zinc-800 font-medium"
          >
            {linkCopied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-emerald-400 font-semibold truncate">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-zinc-400 transition-colors" />
                <span className="truncate">Copy Link</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Banner Preview Modal */}
      <PreviewBannerModal
        isOpen={isPreviewModalOpen}
        onClose={handleClosePreviewModal}
        banner={selectedPreviewBanner}
        bannerPath={bannerPath}
        userDb={userDb}
        onUpdated={handleBannerUpdated}
        onViewPhoto={handleViewPhoto}
        onEdit={(b) => {
          handleClosePreviewModal();
          handleOpenEditModal(b);
        }}
      />

      {/* Banner Detail View Modal */}
      <ViewBannerModal
        isOpen={isViewModalOpen}
        onClose={handleCloseViewModal}
        banner={selectedViewBanner}
        allColumns={dynamicColumns}
        onViewPhoto={handleViewPhoto}
      />

      {/* Edit Banner Modal */}
      <EditBannerModal
        isOpen={isEditModalOpen}
        onClose={handleCloseEditModal}
        banner={selectedEditBanner}
        bannerPath={bannerPath}
        onUpdated={handleBannerUpdated}
        userDb={userDb}
        currentUsername={currentUsername}
        rawProjectId={rawProjectId}
        allColumns={dynamicColumns}
        onViewPhoto={handleViewPhoto}
      />

      {/* Delete Banner Modal */}
      <DeleteBannerModal
        isOpen={isDeleteModalOpen}
        onClose={handleCloseDeleteModal}
        banner={selectedDeleteBanner}
        bannerPath={bannerPath}
        onDeleted={handleBannerDeleted}
        userDb={userDb}
        currentUsername={currentUsername}
        rawProjectId={rawProjectId}
        onViewPhoto={handleViewPhoto}
      />

      {/* Toggle Banner Status Modal */}
      <ToggleBannerStatusModal
        isOpen={isStatusModalOpen}
        onClose={handleCloseStatusModal}
        banner={selectedStatusBanner}
        bannerPath={bannerPath}
        onUpdated={handleBannerUpdated}
        userDb={userDb}
        currentUsername={currentUsername}
        rawProjectId={rawProjectId}
        onViewPhoto={handleViewPhoto}
      />

      {/* Full Screen Image Viewer Modal */}
      <ImageProfileIconView
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        photoURL={viewerPhotoUrl}
        user={viewerBannerObj}
      />

      {/* Top Header Menu Dropdown */}
      {isHeaderMenuOpen && headerMenuCoords && (
        <div
          className={`fixed z-50 w-52 bg-zinc-900 border border-zinc-800 rounded-lg shadow-2xl py-1 text-left font-sans transform transition-[opacity,transform] duration-200 ease-out origin-top header-more-menu ${
            animateHeaderMenu ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 -translate-y-1 pointer-events-none"
          }`}
          style={{ top: `${headerMenuCoords.top}px`, left: `${headerMenuCoords.left}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              setAnimateHeaderMenu(false);
              setTimeout(() => {
                setIsHeaderMenuOpen(false);
                setHeaderMenuCoords(null);
                handleOpenAddModal();
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 hover:[&_svg]:text-white grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer text-left font-medium"
          >
            <Plus className="w-4 h-4 text-zinc-400 transition-colors" />
            <span className="truncate">Add New Banner</span>
          </button>

          <div className="my-1 border-t border-zinc-800/80"></div>

          <button
            onClick={() => {
              setAnimateHeaderMenu(false);
              setTimeout(() => {
                setIsHeaderMenuOpen(false);
                setHeaderMenuCoords(null);
                setIsDeleteAllModalOpen(true);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 hover:[&_svg]:text-red-300 grid grid-cols-[16px_1fr] gap-3 items-center transition-colors cursor-pointer text-left font-medium group"
          >
            <Trash2 className="w-4 h-4 text-red-400 group-hover:text-red-300 transition-colors shrink-0" />
            <span className="truncate">Delete All Banners</span>
          </button>
        </div>
      )}

      {/* Add Banner Modal */}
      <AddBannerModal
        isOpen={isAddModalOpen}
        onClose={handleCloseAddModal}
        bannerPath={bannerPath}
        onAdded={handleBannerAdded}
        userDb={userDb}
        currentUsername={currentUsername}
        rawProjectId={rawProjectId}
        allColumns={dynamicColumns}
      />

      {/* Delete All Banners Modal */}
      <DeleteAllBannersModal
        isOpen={isDeleteAllModalOpen}
        onClose={() => setIsDeleteAllModalOpen(false)}
        bannerPath={bannerPath}
        bannersCount={bannersList.length}
        bannersList={bannersList}
        onAllDeleted={() => setBannersList([])}
        userDb={userDb}
      />
    </div>
  );
}

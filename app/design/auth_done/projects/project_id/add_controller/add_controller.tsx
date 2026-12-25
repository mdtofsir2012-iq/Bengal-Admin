"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Check, Users, Package, ShoppingCart, AlertCircle, X, Loader2, MoreHorizontal, Trash2, Image as ImageIcon, Info, SlidersHorizontal, GalleryHorizontal } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, collection, setDoc, serverTimestamp, query, where, getDocs, onSnapshot } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";
import { getSvgIconUrl } from "@/lib/svgIcons";
import DeleteControllerModal from "./DeleteControllerModal";
import AddNewControllerModal from "./AddNewControllerModal";
import ProjectNotFound from "@/components/dashboard/projects/ProjectNotFound";

export default function AddControllerScreen() {
  const router = useRouter();
  const { setIsLoading } = useLoading();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "demo_project";

  const [loading, setLoading] = useState(true);
  const [projectNotFound, setProjectNotFound] = useState(false);
  const [savingPath, setSavingPath] = useState<string | null>(null);
  const [addedPresets, setAddedPresets] = useState<Record<string, boolean>>({});
  const [allControllers, setAllControllers] = useState<Array<{ id: string; name: string; path: string; iconUrl: string }>>([]);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [activeDropdownPreset, setActiveDropdownPreset] = useState<string | null>(null);
  const [dropdownCoords, setDropdownCoords] = useState<{ top: number; left: number } | null>(null);
  const [animateDropdown, setAnimateDropdown] = useState(false);
  const [selectedControllerItem, setSelectedControllerItem] = useState<{ path: string; name: string; id: string } | null>(null);

  const [username, setUsername] = useState("user");
  const [actualDocId, setActualDocId] = useState(rawProjectId);
  const [projectData, setProjectData] = useState<{ projectName?: string }>({});

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedPresetToDelete, setSelectedPresetToDelete] = useState<{ path: string; name: string } | null>(null);

  const [isAddNewModalOpen, setIsAddNewModalOpen] = useState(false);
  const [selectedBasePreset, setSelectedBasePreset] = useState<{ name: string; path: string; icon: string; baseId?: string } | null>(null);
  const [showInfoModal, setShowInfoModal] = useState(false);

  useEffect(() => {
    setIsLoading(loading);
  }, [loading, setIsLoading]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest(".more-dropdown-menu") || target.closest(".more-btn")) {
        return;
      }
      setAnimateDropdown(false);
      setTimeout(() => {
        setActiveDropdownPreset(null);
        setDropdownCoords(null);
      }, 200);
    };
    if (activeDropdownPreset) {
      document.addEventListener("click", handleClickOutside);
      return () => document.removeEventListener("click", handleClickOutside);
    }
  }, [activeDropdownPreset]);

  useEffect(() => {
    const handleInfoClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".info-modal-container")) {
        setShowInfoModal(false);
      }
    };
    if (showInfoModal) {
      document.addEventListener("click", handleInfoClickOutside);
      return () => document.removeEventListener("click", handleInfoClickOutside);
    }
  }, [showInfoModal]);

  useEffect(() => {
    let isMounted = true;
    let unsubscribeSnapshot: (() => void) | null = null;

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
          if (isMounted) setUsername(uName);

          let targetDocId = rawProjectId;
          const projRef = doc(db, "users", uName, "projects", rawProjectId);
          const projSnap = await getDoc(projRef);

          if (projSnap.exists()) {
            targetDocId = projSnap.id;
            if (isMounted) {
              setActualDocId(targetDocId);
              setProjectData(projSnap.data());
            }
          } else {
            const qProj = query(collection(db, "users", uName, "projects"), where("projectId", "==", rawProjectId));
            const qSnap = await getDocs(qProj);
            if (!qSnap.empty) {
              const realDoc = qSnap.docs[0];
              targetDocId = realDoc.id;
              if (isMounted) {
                setActualDocId(targetDocId);
                setProjectData(realDoc.data());
              }
            } else {
              if (isMounted) {
                setProjectNotFound(true);
                setLoading(false);
              }
              return;
            }
          }

          // Real-time listener for controllers to sync added state instantly
          const controllerCollRef = collection(db, "users", uName, "projects", targetDocId, "controller");
          unsubscribeSnapshot = onSnapshot(
            controllerCollRef,
            (snapshot: any) => {
              const presetsMap: Record<string, boolean> = {};
              const list: Array<{ id: string; name: string; path: string; iconUrl: string }> = [];
              snapshot.forEach((docSnap: any) => {
                const data = docSnap.data();
                const pathVal = data.path || docSnap.id;
                presetsMap[pathVal] = true;
                if (data.id) {
                  const cleanId = data.id.replace("preset_", "").trim();
                  presetsMap[cleanId] = true;
                }
                list.push({
                  id: data.id || "users",
                  name: data.name || pathVal,
                  path: pathVal,
                  iconUrl: data.iconUrl || ""
                });
              });
              if (isMounted) {
                setAddedPresets(presetsMap);
                setAllControllers(list);
                setLoading(false);
              }
            },
            (err: any) => {
              console.error("Error listening to controllers:", err);
              if (isMounted) {
                setLoading(false);
              }
            }
          );
        } catch (err) {
          console.error("Error fetching project data:", err);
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
      if (unsubscribeSnapshot) unsubscribeSnapshot();
    };
  }, [rawProjectId, router]);

  const handleAddPreset = async (name: string, path: string, iconUrlVal: string) => {
    if (savingPath) return;
    setSavingPath(path);
    setSuccessMessage("");
    setErrorMessage("");

    try {
      const controllerId = path;
      const controllerRef = doc(db, "users", username, "projects", actualDocId, "controller", controllerId);

      const newItem = {
        id: path,
        name,
        path,
        iconUrl: iconUrlVal,
        createdAt: serverTimestamp(),
      };

      await setDoc(controllerRef, newItem);

      setAddedPresets((prev) => ({ ...prev, [path]: true }));
      setSuccessMessage(`"${name}" controller added successfully!`);
      setTimeout(() => setSuccessMessage(""), 3000);
    } catch (err: any) {
      console.error("Error saving preset controller:", err);
      setErrorMessage("Failed to save preset controller. Please try again.");
      setTimeout(() => setErrorMessage(""), 3000);
    } finally {
      setSavingPath(null);
    }
  };

  const handleMoreClick = (e: React.MouseEvent, presetPath: string, presetName: string, presetId: string) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    if (activeDropdownPreset === presetPath) {
      setAnimateDropdown(false);
      setTimeout(() => {
        setActiveDropdownPreset(null);
        setDropdownCoords(null);
        setSelectedControllerItem(null);
      }, 200);
    } else {
      setDropdownCoords({
        top: rect.bottom + 6,
        left: rect.left - 30, // shift slightly left
      });
      setActiveDropdownPreset(presetPath);
      setSelectedControllerItem({ path: presetPath, name: presetName, id: presetId });
      requestAnimationFrame(() => setAnimateDropdown(true));
    }
  };

  const handleDeleteClick = (path: string, name: string) => {
    setAnimateDropdown(false);
    setTimeout(() => {
      setActiveDropdownPreset(null);
      setDropdownCoords(null);
      setSelectedControllerItem(null);
      setSelectedPresetToDelete({ path, name });
      setIsDeleteModalOpen(true);
    }, 200);
  };

  if (loading) {
    return (
      <div className="space-y-8 pb-12 animate-pulse">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
          <div className="space-y-2">
            <div className="w-36 h-8 bg-zinc-800/80 rounded-md"></div>
            <div className="w-72 h-4 bg-zinc-800/50 rounded-md"></div>
          </div>
        </div>

        {/* Header Navigation Tabs */}
        <div className="flex items-center gap-8 border-b border-zinc-800 pb-3">
          <div className="w-28 h-5 bg-zinc-800/80 rounded-md"></div>
          <div className="w-32 h-5 bg-zinc-800/40 rounded-md"></div>
        </div>

        {/* Recommended Controllers Skeleton */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-6 space-y-4">
          <div className="space-y-2 border-b border-zinc-800 pb-3">
            <div className="w-48 h-5 bg-zinc-800/80 rounded"></div>
            <div className="w-72 h-3 bg-zinc-800/50 rounded"></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-md p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-6 h-6 bg-zinc-800 rounded"></div>
                <div className="space-y-1">
                  <div className="w-24 h-4 bg-zinc-800 rounded"></div>
                  <div className="w-16 h-3 bg-zinc-800/60 rounded"></div>
                </div>
              </div>
              <div className="w-16 h-8 bg-zinc-800/80 rounded-md"></div>
            </div>
            <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-md p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-6 h-6 bg-zinc-800 rounded"></div>
                <div className="space-y-1">
                  <div className="w-24 h-4 bg-zinc-800 rounded"></div>
                  <div className="w-16 h-3 bg-zinc-800/60 rounded"></div>
                </div>
              </div>
              <div className="w-16 h-8 bg-zinc-800/80 rounded-md"></div>
            </div>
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
            Controllers
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Manage controllers for project <span className="text-zinc-200 font-mono">{projectData?.projectName || rawProjectId}</span>.
          </p>
        </div>
      </div>

      {/* Header Navigation Tabs */}
      <div className="flex items-center gap-8 border-b border-zinc-800">
        <Link
          href={`/projects/${rawProjectId}/add-controller`}
          className="pb-3 text-sm font-semibold text-blue-500 border-b-2 border-blue-500 -mb-[1px] transition-colors cursor-pointer relative"
        >
          Add Controllers
        </Link>
        <Link
          href={`/projects/${rawProjectId}/add-controller/list`}
          className="pb-3 text-sm font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer relative"
        >
          Controllers List
        </Link>
      </div>

      {/* Available Controllers Grid */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-6 space-y-4 shadow-xl">
        <div className="border-b border-zinc-800 pb-3 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-white">Available Controllers</h3>

              {/* Info Icon & Click-to-Open Popover */}
              <div className="relative inline-block info-modal-container">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowInfoModal((prev) => !prev);
                  }}
                  className="text-zinc-300 hover:text-white transition-colors cursor-pointer inline-flex items-center justify-center bg-transparent border-0 p-0 focus:outline-none"
                >
                  <Info className="w-4 h-4 text-zinc-300 hover:text-white transition-colors" />
                </button>

                {showInfoModal && (
                  <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
                    onClick={() => setShowInfoModal(false)}
                  >
                    <div
                      className="relative w-[92%] max-w-md sm:max-w-lg bg-zinc-900 border border-zinc-700/80 rounded-xl p-5 sm:p-6 shadow-2xl space-y-5 text-white transform transition-all duration-200 animate-in zoom-in-95 max-h-[85vh] overflow-y-auto"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Modal Header */}
                      <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                        <div>
                          <h3 className="text-sm sm:text-base font-bold tracking-tight text-white flex items-center gap-2">
                            <Info className="w-5 h-5 text-zinc-300" />
                            <span>Controller Information</span>
                          </h3>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            Overview of controller routing and path configuration
                          </p>
                        </div>
                        <button
                          onClick={() => setShowInfoModal(false)}
                          className="px-2.5 py-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer transition-colors flex items-center justify-center"
                          title="Close"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      {/* Modal Content */}
                      <div className="space-y-4 text-xs sm:text-sm leading-relaxed">
                        <div className="p-3.5 bg-zinc-950/80 border border-zinc-800 rounded-lg space-y-1.5">
                          <h5 className="font-bold text-zinc-100 text-xs sm:text-sm">
                            Collection Path Flexibility
                          </h5>
                          <p className="text-zinc-300 text-xs sm:text-sm leading-normal">
                            While default paths (such as <code className="text-blue-400 font-mono font-semibold">users</code>, <code className="text-blue-400 font-mono font-semibold">products</code>, or <code className="text-blue-400 font-mono font-semibold">orders</code>) are suggested based on controller names, you can assign any custom Firestore collection path to match your application backend structure.
                          </p>
                        </div>

                        <div className="p-3.5 bg-zinc-950/80 border border-zinc-800 rounded-lg space-y-2">
                          <h5 className="font-bold text-zinc-100 text-xs sm:text-sm">
                            Why Add Controllers?
                          </h5>
                          <ul className="list-disc list-inside space-y-1.5 text-zinc-300 text-xs sm:text-sm">
                            <li>Seamlessly connect your app or website Firestore database to the admin sidebar.</li>
                            <li>Get automatic real-time data table views, schema detection, and field editors.</li>
                            <li>Fully customize controller display names, icons, and routing paths as needed.</li>
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Select and add controllers to your project sidebar.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-md p-4 flex items-center justify-between gap-4 hover:border-zinc-700 transition-colors">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="shrink-0 flex items-center justify-center">
                <Users className="w-6 h-6 text-zinc-300" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-bold text-white truncate">
                  Users
                </h4>
                <p className="text-xs text-zinc-400 font-mono truncate">
                  Path: <span className="text-blue-400">users or custom</span>
                </p>
              </div>
            </div>

            {addedPresets["users"] ? (
              <button
                type="button"
                onClick={(e) => handleMoreClick(e, "users", "Users", "users")}
                className="px-2.5 py-2 rounded-md transition-colors shrink-0 flex items-center justify-center shadow-sm bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white cursor-pointer border border-zinc-700/60 more-btn"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={savingPath !== null}
                onClick={() => handleAddPreset("Users", "users", getSvgIconUrl("lucide", "users", "white"))}
                className="px-3.5 py-2 rounded-md text-xs font-semibold transition-colors shrink-0 flex items-center gap-1.5 shadow-sm bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-white cursor-pointer border border-zinc-700/60"
              >
                {savingPath === "users" ? (
                  <>
                    <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Adding...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-md p-4 flex items-center justify-between gap-4 hover:border-zinc-700 transition-colors">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="shrink-0 flex items-center justify-center">
                <Package className="w-6 h-6 text-zinc-300" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-bold text-white truncate">
                  Product
                </h4>
                <p className="text-xs text-zinc-400 font-mono truncate">
                  Path: <span className="text-blue-400">products or custom</span>
                </p>
              </div>
            </div>

            {addedPresets["products"] ? (
              <button
                type="button"
                onClick={(e) => handleMoreClick(e, "products", "Product", "products")}
                className="px-2.5 py-2 rounded-md transition-colors shrink-0 flex items-center justify-center shadow-sm bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white cursor-pointer border border-zinc-700/60 more-btn"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={savingPath !== null}
                onClick={() => handleAddPreset("Product", "products", getSvgIconUrl("lucide", "package", "white"))}
                className="px-3.5 py-2 rounded-md text-xs font-semibold transition-colors shrink-0 flex items-center gap-1.5 shadow-sm bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-white cursor-pointer border border-zinc-700/60"
              >
                {savingPath === "products" ? (
                  <>
                    <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Adding...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-md p-4 flex items-center justify-between gap-4 hover:border-zinc-700 transition-colors">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="shrink-0 flex items-center justify-center">
                <ShoppingCart className="w-6 h-6 text-zinc-300" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-bold text-white truncate">
                  Orders
                </h4>
                <p className="text-xs text-zinc-400 font-mono truncate">
                  Path: <span className="text-blue-400">orders or custom</span>
                </p>
              </div>
            </div>

            {addedPresets["orders"] ? (
              <button
                type="button"
                onClick={(e) => handleMoreClick(e, "orders", "Orders", "orders")}
                className="px-2.5 py-2 rounded-md transition-colors shrink-0 flex items-center justify-center shadow-sm bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white cursor-pointer border border-zinc-700/60 more-btn"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={savingPath !== null}
                onClick={() => handleAddPreset("Orders", "orders", getSvgIconUrl("lucide", "shopping-cart", "white"))}
                className="px-3.5 py-2 rounded-md text-xs font-semibold transition-colors shrink-0 flex items-center gap-1.5 shadow-sm bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-white cursor-pointer border border-zinc-700/60"
              >
                {savingPath === "orders" ? (
                  <>
                    <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Adding...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-md p-4 flex items-center justify-between gap-4 hover:border-zinc-700 transition-colors">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="shrink-0 flex items-center justify-center">
                <GalleryHorizontal className="w-6 h-6 text-zinc-300" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-bold text-white truncate">
                  Banners
                </h4>
                <p className="text-xs text-zinc-400 font-mono truncate">
                  Path: <span className="text-blue-400">banners or custom</span>
                </p>
              </div>
            </div>

            {addedPresets["banners"] ? (
              <button
                type="button"
                onClick={(e) => handleMoreClick(e, "banners", "Banners", "banners")}
                className="px-2.5 py-2 rounded-md transition-colors shrink-0 flex items-center justify-center shadow-sm bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white cursor-pointer border border-zinc-700/60 more-btn"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={savingPath !== null}
                onClick={() => handleAddPreset("Banners", "banners", getSvgIconUrl("lucide", "gallery-horizontal", "white"))}
                className="px-3.5 py-2 rounded-md text-xs font-semibold transition-colors shrink-0 flex items-center gap-1.5 shadow-sm bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-white cursor-pointer border border-zinc-700/60"
              >
                {savingPath === "banners" ? (
                  <>
                    <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Adding...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </>
                )}
              </button>
            )}
          </div>


        </div>
      </div>

      {/* Action Dropdown Menu */}
      {activeDropdownPreset && dropdownCoords && (
        <div
          className={`fixed z-50 w-36 bg-zinc-900 border border-zinc-800 rounded-lg shadow-2xl py-1 text-left font-sans transform transition-all duration-200 ease-out origin-top more-dropdown-menu ${
            animateDropdown ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 -translate-y-1 pointer-events-none"
          }`}
          style={{ top: `${dropdownCoords.top}px`, left: `${dropdownCoords.left}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              const item = selectedControllerItem;
              handleDeleteClick(item?.path || activeDropdownPreset || "", item?.name || activeDropdownPreset || "");
            }}
            className="w-full px-3.5 py-2 text-xs text-red-400 hover:text-red-300 hover:bg-zinc-800 flex items-center gap-2 transition-colors cursor-pointer group"
          >
            <Trash2 className="w-3.5 h-3.5 text-red-400 group-hover:text-red-300 transition-colors" />
            <span>Delete</span>
          </button>
          <button
            onClick={() => {
              setAnimateDropdown(false);
              const item = selectedControllerItem;
              const bp = item?.path || activeDropdownPreset || "";
              const baseIdVal = item?.id || (bp === "users" ? "users" : bp === "products" ? "products" : bp === "orders" ? "orders" : bp === "banners" ? "banners" : bp === "sliders" ? "sliders" : "custom");
              const bName = baseIdVal === "users" ? "Users" : baseIdVal === "products" ? "Product" : baseIdVal === "orders" ? "Orders" : baseIdVal === "banners" ? "Banners" : baseIdVal === "sliders" ? "Sliders" : "Custom";
              const bIcon = baseIdVal === "users" ? "users" : baseIdVal === "products" ? "package" : baseIdVal === "orders" ? "shopping-cart" : baseIdVal === "banners" ? "image" : baseIdVal === "sliders" ? "sliders-horizontal" : "folder";
              setTimeout(() => {
                setActiveDropdownPreset(null);
                setDropdownCoords(null);
                setSelectedControllerItem(null);
                setSelectedBasePreset({ name: bName, path: bp, icon: bIcon, baseId: baseIdVal });
                setIsAddNewModalOpen(true);
              }, 200);
            }}
            className="w-full px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 flex items-center gap-2 transition-colors cursor-pointer group border-t border-zinc-800"
          >
            <Plus className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" />
            <span>Add New</span>
          </button>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteControllerModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        presetPath={selectedPresetToDelete?.path || null}
        presetName={selectedPresetToDelete?.name || ""}
        username={username}
        projectId={actualDocId}
        onSuccess={() => {
          if (selectedPresetToDelete) {
            setAddedPresets((prev) => {
              const newPresets = { ...prev };
              delete newPresets[selectedPresetToDelete.path];
              return newPresets;
            });
            setSuccessMessage(`"${selectedPresetToDelete.name}" controller deleted successfully!`);
            setTimeout(() => setSuccessMessage(""), 3000);
          }
        }}
      />

      {/* Add New Controller Modal */}
      <AddNewControllerModal
        isOpen={isAddNewModalOpen}
        onClose={() => setIsAddNewModalOpen(false)}
        username={username}
        projectId={actualDocId}
        baseName={selectedBasePreset?.name || ""}
        basePath={selectedBasePreset?.path || ""}
        baseIconName={selectedBasePreset?.icon || "folder"}
        baseId={(selectedBasePreset as any)?.baseId || "users"}
        onSuccess={(name, path) => {
          setAddedPresets((prev) => ({ ...prev, [path]: true }));
          setSuccessMessage(`Custom controller "${name}" created successfully!`);
          setTimeout(() => setSuccessMessage(""), 3000);
        }}
      />

      {/* Floating Bottom-Right Toast Notice Popup */}
      {successMessage && (
        <div className="fixed bottom-6 right-6 z-[100] w-[90%] max-w-sm p-4 rounded-lg bg-zinc-900 border border-emerald-500/40 text-emerald-400 text-xs sm:text-sm font-medium flex items-center justify-between gap-3 shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="flex items-center gap-2.5 min-w-0">
            <Check className="w-5 h-5 shrink-0 text-emerald-400" />
            <span className="truncate">{successMessage}</span>
          </div>
          <button
            onClick={() => setSuccessMessage("")}
            className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
            title="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="fixed bottom-6 right-6 z-[100] w-[90%] max-w-sm p-4 rounded-lg bg-zinc-900 border border-red-500/40 text-red-400 text-xs sm:text-sm font-medium flex items-center justify-between gap-3 shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertCircle className="w-5 h-5 shrink-0 text-red-400" />
            <span className="truncate">{errorMessage}</span>
          </div>
          <button
            onClick={() => setErrorMessage("")}
            className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
            title="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

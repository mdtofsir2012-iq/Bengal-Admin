"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { RefreshCw, Folder, Trash2, Users, Package, ShoppingCart, Pencil, X, Globe, Check, AlertCircle, Loader2, Image as ImageIcon, GalleryHorizontal } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, collection, getDocs, deleteDoc, setDoc, onSnapshot, query, where } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";
import IconBrowserModal from "@/components/dashboard/projects/IconBrowserModal";

interface ControllerItem {
  id: string;
  name: string;
  path: string;
  iconUrl: string;
}

export default function ControllersListScreen() {
  const router = useRouter();
  const { setIsLoading } = useLoading();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "demo_project";

  const [loading, setLoading] = useState(true);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [username, setUsername] = useState("user");
  const [actualDocId, setActualDocId] = useState(rawProjectId);
  const [projectData, setProjectData] = useState<{ projectName?: string }>({});
  const [controllers, setControllers] = useState<ControllerItem[]>([]);
  const [failedIcons, setFailedIcons] = useState<Record<string, boolean>>({});

  // Delete Modal state
  const [controllerToDelete, setControllerToDelete] = useState<ControllerItem | null>(null);
  const [isRendered, setIsRendered] = useState(false);
  const [animateModal, setAnimateModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Edit Modal state
  const [editingController, setEditingController] = useState<ControllerItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editPath, setEditPath] = useState("");
  const [editIconUrl, setEditIconUrl] = useState("");
  const [isEditIconModalOpen, setIsEditIconModalOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [isEditModalRendered, setIsEditModalRendered] = useState(false);
  const [animateEditModal, setAnimateEditModal] = useState(false);

  useEffect(() => {
    if (controllerToDelete) {
      setIsRendered(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setAnimateModal(true);
        });
      });
    } else {
      setAnimateModal(false);
      const timer = setTimeout(() => setIsRendered(false), 300);
      return () => clearTimeout(timer);
    }
  }, [controllerToDelete]);

  useEffect(() => {
    if (editingController) {
      setEditName(editingController.name);
      setEditPath(editingController.path);
      setEditIconUrl(editingController.iconUrl);
      setIsEditModalRendered(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setAnimateEditModal(true);
        });
      });
    } else {
      setAnimateEditModal(false);
      const timer = setTimeout(() => setIsEditModalRendered(false), 300);
      return () => clearTimeout(timer);
    }
  }, [editingController]);

  const handleSmoothClose = () => {
    setAnimateModal(false);
    setTimeout(() => {
      setControllerToDelete(null);
    }, 300);
  };

  const handleSmoothCloseEdit = () => {
    setAnimateEditModal(false);
    setTimeout(() => {
      setEditingController(null);
    }, 300);
  };

  const getDisplayIconUrl = (rawUrl: string) => {
    if (!rawUrl) return "";
    let url = rawUrl.trim();
    if (url.includes("api.iconify.design")) {
      url = url.replace(/api\.iconify\.design\/([^:]+):(.+)/, "api.iconify.design/$1/$2");
      if (!url.includes("color=")) {
        url = url.includes("?") ? `${url}&color=white` : `${url}?color=white`;
      }
      if (!url.includes("width=")) {
        url = `${url}&width=24&height=24`;
      }
    }
    return url;
  };

  useEffect(() => {
    setIsLoading(loading);
  }, [loading, setIsLoading]);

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
              targetDocId = qSnap.docs[0].id;
              if (isMounted) {
                setActualDocId(targetDocId);
                setProjectData(qSnap.docs[0].data());
              }
            }
          }

          // Real-time listener on controller subcollection for instant 0-delay updates
          const controllerCollRef = collection(db, "users", uName, "projects", targetDocId, "controller");
          unsubscribeSnapshot = onSnapshot(
            controllerCollRef,
            (snapshot: any) => {
              const items: ControllerItem[] = [];
              snapshot.forEach((docSnap: any) => {
                const data = docSnap.data();
                items.push({
                  id: docSnap.id,
                  name: data.name || "",
                  path: data.path || "",
                  iconUrl: data.iconUrl || "",
                });
              });
              if (isMounted) {
                setControllers(items);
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
          console.error("Error initializing controllers list:", err);
          if (isMounted) {
            setLoading(false);
          }
        }
      } else {
        if (isMounted) {
          setLoading(false);
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribeAuth();
      if (unsubscribeSnapshot) unsubscribeSnapshot();
    };
  }, [rawProjectId]);

  const handleConfirmDelete = async () => {
    if (!controllerToDelete) return;
    const deletedName = controllerToDelete.name;
    setDeleting(true);
    setSuccessMessage("");
    setErrorMessage("");
    try {
      const controllerRef = doc(db, "users", username, "projects", actualDocId, "controller", controllerToDelete.id);
      await deleteDoc(controllerRef);
      setControllers((prev) => prev.filter((item) => item.id !== controllerToDelete.id));
      handleSmoothClose();
      setSuccessMessage(`"${deletedName}" controller deleted successfully!`);
      setTimeout(() => setSuccessMessage(""), 3000);
    } catch (err) {
      console.error("Error deleting controller:", err);
      setErrorMessage("Failed to delete controller. Please try again.");
      setTimeout(() => setErrorMessage(""), 3000);
    } finally {
      setDeleting(false);
    }
  };

  const hasChanges = editingController
    ? editName.trim() !== editingController.name ||
      editPath.trim() !== editingController.path ||
      editIconUrl.trim() !== editingController.iconUrl
    : false;

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingController || !editName.trim() || !editPath.trim() || !hasChanges || savingEdit) return;

    const updatedName = editName.trim();
    setSavingEdit(true);
    setSuccessMessage("");
    setErrorMessage("");
    try {
      const controllerRef = doc(db, "users", username, "projects", actualDocId, "controller", editingController.id);
      const updatedData = {
        name: updatedName,
        path: editPath.trim().replace(/^\/+/, ""),
        iconUrl: editIconUrl.trim(),
      };
      await setDoc(controllerRef, updatedData, { merge: true });

      setControllers((prev) =>
        prev.map((item) => (item.id === editingController.id ? { ...item, ...updatedData } : item))
      );
      handleSmoothCloseEdit();
      setSuccessMessage(`"${updatedName}" controller updated successfully!`);
      setTimeout(() => setSuccessMessage(""), 3000);
    } catch (err) {
      console.error("Error updating controller:", err);
      setErrorMessage("Failed to update controller. Please try again.");
      setTimeout(() => setErrorMessage(""), 3000);
    } finally {
      setSavingEdit(false);
    }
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
          <div className="w-28 h-5 bg-zinc-800/40 rounded-md"></div>
          <div className="w-32 h-5 bg-zinc-800/80 rounded-md"></div>
        </div>

        {/* Collection Path Controllers List Card Skeleton */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-6 space-y-6 shadow-xl">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
            <div className="space-y-1.5">
              <div className="w-44 h-5 bg-zinc-800/80 rounded"></div>
              <div className="w-64 h-3 bg-zinc-800/50 rounded"></div>
            </div>
            <div className="w-16 h-7 bg-zinc-800/80 rounded-md"></div>
          </div>

          <div className="space-y-3">
            <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-md p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-6 h-6 bg-zinc-800 rounded shrink-0"></div>
                <div className="space-y-1">
                  <div className="w-28 h-4 bg-zinc-800 rounded"></div>
                  <div className="w-20 h-3 bg-zinc-800/60 rounded"></div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-8 h-8 bg-zinc-800 rounded-md shrink-0"></div>
                <div className="w-8 h-8 bg-zinc-800 rounded-md shrink-0"></div>
              </div>
            </div>
            <div className="bg-zinc-950/80 border border-zinc-800/80 rounded-md p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-6 h-6 bg-zinc-800 rounded shrink-0"></div>
                <div className="space-y-1">
                  <div className="w-32 h-4 bg-zinc-800 rounded"></div>
                  <div className="w-24 h-3 bg-zinc-800/60 rounded"></div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-8 h-8 bg-zinc-800 rounded-md shrink-0"></div>
                <div className="w-8 h-8 bg-zinc-800 rounded-md shrink-0"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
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
            Manage and view configured sidebar controllers for project <span className="text-zinc-200 font-mono">{projectData?.projectName || rawProjectId}</span>.
          </p>
        </div>
      </div>

      {/* Header Navigation Tabs */}
      <div className="flex items-center gap-8 border-b border-zinc-800">
        <Link
          href={`/projects/${rawProjectId}/add-controller`}
          className="pb-3 text-sm font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer relative"
        >
          Add Controllers
        </Link>
        <Link
          href={`/projects/${rawProjectId}/add-controller/list`}
          className="pb-3 text-sm font-semibold text-blue-500 border-b-2 border-blue-500 -mb-[1px] transition-colors cursor-pointer relative"
        >
          Controllers List
        </Link>
      </div>

      {/* Configured Controllers List Card */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-6 space-y-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div>
            <h3 className="text-base font-bold text-white">Configured Controllers</h3>
            <p className="text-xs text-zinc-400 mt-1">
              Active controllers configured for sidebar navigation.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-md bg-zinc-800/80 border border-zinc-700/80 text-xs font-semibold text-zinc-300">
            Total: {controllers.length}
          </span>
        </div>

        {controllers.length === 0 ? (
          <div className="py-16 text-center space-y-2 border border-dashed border-zinc-800 rounded-md">
            <p className="text-xs text-zinc-400">No controllers added yet.</p>
            <p className="text-[11px] text-zinc-500">Add controllers from the &quot;Add Controller&quot; tab.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {controllers.map((item) => (
              <div
                key={item.id}
                className="bg-zinc-950/80 border border-zinc-800/80 rounded-md p-4 flex items-center justify-between gap-4 hover:border-zinc-700 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="shrink-0 flex items-center justify-center">
                    {item.iconUrl && !failedIcons[item.id] ? (
                      <img
                        src={getDisplayIconUrl(item.iconUrl)}
                        alt={item.name}
                        className="w-6 h-6 object-contain"
                        onError={() => {
                          setFailedIcons((prev) => ({ ...prev, [item.id]: true }));
                        }}
                      />
                    ) : item.path.toLowerCase().includes("user") || item.name.toLowerCase().includes("user") ? (
                      <Users className="w-5 h-5 text-white" />
                    ) : item.path.toLowerCase().includes("product") || item.name.toLowerCase().includes("product") ? (
                      <Package className="w-5 h-5 text-white" />
                    ) : item.path.toLowerCase().includes("order") || item.name.toLowerCase().includes("order") ? (
                      <ShoppingCart className="w-5 h-5 text-white" />
                    ) : item.path.toLowerCase().includes("banner") || item.name.toLowerCase().includes("banner") || item.path.toLowerCase().includes("slider") || item.name.toLowerCase().includes("slider") ? (
                      <GalleryHorizontal className="w-5 h-5 text-white" />
                    ) : (
                      <Folder className="w-5 h-5 text-zinc-400" />
                    )}
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <h4 className="text-sm font-bold text-white truncate">
                      {item.name}
                    </h4>
                    <p className="text-xs text-zinc-400 font-mono truncate">
                      Path: <span className="text-blue-400">{item.path}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingController(item)}
                    className="p-2 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    title="Edit controller"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setControllerToDelete(item)}
                    className="p-2 text-zinc-400 hover:text-red-400 transition-colors cursor-pointer"
                    title="Remove controller"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delete Controller Confirmation Modal */}
      {isRendered && controllerToDelete && (
        <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md transition-opacity duration-300 ease-in-out ${animateModal ? "opacity-100" : "opacity-0"}`}>
          <div className={`w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-md p-6 shadow-2xl space-y-4 text-white text-center transform transition-all duration-300 ease-out ${
            animateModal ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-4"
          }`}>
            <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto text-red-400">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">Delete Controller?</h3>
            <p className="text-xs text-zinc-400">
              Are you sure you want to delete controller <strong className="text-white">{controllerToDelete.name}</strong>? This action cannot be undone.
            </p>
            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={handleSmoothClose}
                disabled={deleting}
                className="flex-1 py-2 rounded-md text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="flex-1 py-2 rounded-md text-xs font-semibold bg-red-600 hover:bg-red-500 text-white transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {deleting ? (
                  <>
                    <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Deleting...</span>
                  </>
                ) : (
                  "Delete"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Controller Modal */}
      {isEditModalRendered && editingController && (
        <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md transition-opacity duration-300 ease-in-out ${animateEditModal ? "opacity-100" : "opacity-0"}`}>
          <div className={`w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-lg p-6 shadow-2xl space-y-6 text-white transform transition-all duration-300 ease-out ${
            animateEditModal ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-4"
          }`}>
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-white">Edit Controller</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Update collection path details and icon URL.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSmoothCloseEdit}
                className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">
                  Controller Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g. User Controller"
                  className="w-full px-3.5 py-2.5 rounded-md bg-zinc-950 border border-zinc-800 text-white text-xs placeholder:text-zinc-600 focus:outline-none focus:border-blue-600 transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">
                  Collection Path
                </label>
                <input
                  type="text"
                  required
                  value={editPath}
                  onChange={(e) => setEditPath(e.target.value.replace(/[^a-zA-Z0-9_\/]/g, ""))}
                  placeholder="e.g. users"
                  className="w-full px-3.5 py-2.5 rounded-md bg-zinc-950 border border-zinc-800 text-white text-xs placeholder:text-zinc-600 focus:outline-none focus:border-blue-600 transition-colors font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">
                  Icon URL
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      required
                      value={editIconUrl}
                      onChange={(e) => setEditIconUrl(e.target.value)}
                      placeholder="https://example.com/icon.png"
                      className="w-full pl-3.5 pr-9 py-2.5 rounded-md bg-zinc-950 border border-zinc-800 text-white text-xs placeholder:text-zinc-600 focus:outline-none focus:border-blue-600 transition-colors font-mono"
                    />
                    {editIconUrl.trim() && (
                      <div className="absolute right-2.5 top-2.5 text-zinc-500 pointer-events-none">
                        <img
                          src={getDisplayIconUrl(editIconUrl.trim())}
                          alt="Preview"
                          className="w-4 h-4 object-contain"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = "none";
                          }}
                        />
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsEditIconModalOpen(true)}
                    className="px-3.5 py-2.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer border border-zinc-700/60 shadow-sm"
                  >
                    <Globe className="w-4 h-4 text-zinc-300" />
                    <span>Browse Icon</span>
                  </button>
                </div>
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleSmoothCloseEdit}
                  disabled={savingEdit}
                  className="flex-1 py-2.5 rounded-md text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit || !hasChanges || !editName.trim() || !editPath.trim()}
                  className={`flex-1 py-2.5 rounded-md text-xs font-semibold transition-colors shadow-sm flex items-center justify-center gap-1.5 ${
                    savingEdit || !hasChanges || !editName.trim() || !editPath.trim()
                      ? "bg-[#27272A] text-zinc-500 cursor-not-allowed"
                      : "bg-[#1D4ED8] hover:bg-[#1a44c7] text-white cursor-pointer"
                  }`}
                >
                  {savingEdit ? (
                    <>
                      <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Saving...</span>
                    </>
                  ) : (
                    "Save"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Online SVG Icon Browser Modal for Edit */}
      <IconBrowserModal
        isOpen={isEditIconModalOpen}
        onClose={() => setIsEditIconModalOpen(false)}
        onSelectIcon={(url) => setEditIconUrl(url)}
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

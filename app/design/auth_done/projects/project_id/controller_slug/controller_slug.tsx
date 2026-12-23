"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { Layers, AlertCircle, Database, Eye } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { doc, getDoc, collection, query, where, getDocs, onSnapshot } from "firebase/firestore";
import { useLoading } from "@/components/dashboard/LoadingContext";
import { subscribeToUserData, UserDataRow, formatFirestoreError } from "@/lib/controllers/users/fetchUserData";
import { getOrInitUserFirebaseApp } from "@/lib/userDatabaseSdk";
import UsersScreen from "@/app/design/auth_done/projects/project_id/users/users";
import ProductsScreen from "@/app/design/auth_done/projects/project_id/products/products";
import OrdersScreen from "@/app/design/auth_done/projects/project_id/orders/orders";
import BannersScreen from "@/app/design/auth_done/projects/project_id/banners/banners";
import ProjectNotFound from "@/components/dashboard/projects/ProjectNotFound";
import ControllerNotFound from "@/components/dashboard/projects/ControllerNotFound";

export default function DynamicControllerScreen() {
  const router = useRouter();
  const { setIsLoading } = useLoading();
  const params = useParams();
  const rawProjectId = (params?.project_id as string) || "demo_project";
  const controllerSlugParam = params?.controller_slug;
  const controllerSlug = Array.isArray(controllerSlugParam)
    ? controllerSlugParam.join("/")
    : (controllerSlugParam as string) || "controller";
  const displayName = controllerSlug.replace(/_/g, " ").replace(/-/g, " ");

  const [loading, setLoading] = useState(true);
  const [projectNotFound, setProjectNotFound] = useState(false);
  const [controllerNotFound, setControllerNotFound] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [actualProjectId, setActualProjectId] = useState<string>("");
  const [projectData, setProjectData] = useState<{ projectName?: string; projectId?: string; apiKey?: string; authDomain?: string; storageBucket?: string; messagingSenderId?: string; appId?: string }>({});
  const [userDb, setUserDb] = useState<any>(null);
  const [currentUsername, setCurrentUsername] = useState<string>("user");
  const [documentsList, setDocumentsList] = useState<UserDataRow[]>([]);
  const [actualCollectionPath, setActualCollectionPath] = useState<string>(controllerSlug);
  const [isBaseUsersController, setIsBaseUsersController] = useState(() => (controllerSlug || "").toLowerCase().includes("user"));
  const [isBaseOrdersController, setIsBaseOrdersController] = useState(() => (controllerSlug || "").toLowerCase().includes("order"));
  const [isBaseBannersController, setIsBaseBannersController] = useState(() => (controllerSlug || "").toLowerCase().includes("banner"));
  const [isBaseProductsController, setIsBaseProductsController] = useState(() => (controllerSlug || "").toLowerCase().includes("product") || (controllerSlug || "").toLowerCase().includes("item") || (controllerSlug || "").toLowerCase().includes("catalog"));
  const [controllerName, setControllerName] = useState(displayName);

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
    setIsLoading(loading || !actualProjectId || !hasLoadedOnce);
  }, [loading, actualProjectId, hasLoadedOnce]);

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

          // Find controller document by ID (controllerSlug) or by path == controllerSlug
          let cData: any = null;
          let realPath = controllerSlug;

          const docRef = doc(db, "users", uName, "projects", targetDocId, "controller", controllerSlug);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
             cData = docSnap.data();
             if (cData.path) realPath = cData.path.trim();
          } else {
             const controllersQuery = query(
               collection(db, "users", uName, "projects", targetDocId, "controller"),
               where("path", "==", controllerSlug)
             );
             const controllersSnap = await getDocs(controllersQuery);
             if (!controllersSnap.empty) {
                cData = controllersSnap.docs[0].data();
                if (cData.path) realPath = cData.path.trim();
             }
          }

          if (!cData) {
             if (isMounted) {
                setControllerNotFound(true);
                setLoading(false);
                setDataLoading(false);
             }
             return;
          }

          if (isMounted) {
             setActualCollectionPath(realPath);
          }

          if (cData) {
             const nameLower = (cData.name || "").toLowerCase();
             const pathLower = (cData.path || "").toLowerCase();
             const idVal = (cData.id || "").toLowerCase();

             if (idVal === "users" || idVal.includes("user") || nameLower.includes("user") || pathLower.includes("user")) {
                if (isMounted) {
                   setIsBaseUsersController(true);
                   if (cData.name) setControllerName(cData.name);
                }
             } else if (idVal === "orders" || idVal.includes("order") || nameLower.includes("order") || pathLower.includes("order")) {
                if (isMounted) {
                   setIsBaseOrdersController(true);
                   if (cData.name) setControllerName(cData.name);
                }
             } else if (idVal === "banners" || idVal.includes("banner") || nameLower.includes("banner") || pathLower.includes("banner")) {
                if (isMounted) {
                   setIsBaseBannersController(true);
                   if (cData.name) setControllerName(cData.name);
                }
             } else {
                if (isMounted) {
                   setIsBaseProductsController(true);
                   if (cData.name) setControllerName(cData.name);
                }
             }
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
  }, [rawProjectId, router]);

  useEffect(() => {
    if (!currentUsername || !actualProjectId || !actualCollectionPath) return;
    setDataLoading(true);
    setHasLoadedOnce(false);
    setFetchError("");

    let liveDocs: UserDataRow[] = [];
    let adminDbDocs: UserDataRow[] = [];
    let liveLoaded = false;
    let adminLoaded = false;

    const updateCombinedData = () => {
      const map = new Map<string, UserDataRow>();
      liveDocs.forEach((p) => map.set(p.id, { ...p }));
      adminDbDocs.forEach((p) => {
        const existing = map.get(p.id);
        if (existing) {
          map.set(p.id, { ...existing, ...p });
        } else {
          map.set(p.id, { ...p });
        }
      });
      const combined = Array.from(map.values());
      setDocumentsList(combined);

      if ((liveLoaded && adminLoaded) || combined.length > 0) {
        setDataLoading(false);
        setHasLoadedOnce(true);
      }
    };

    let unsubLive: (() => void) = () => {};
    if (userDb) {
      unsubLive = subscribeToUserData(
        actualCollectionPath,
        (data) => {
          liveDocs = data;
          liveLoaded = true;
          updateCombinedData();
        },
        (err) => {
          console.warn(`Live ${actualCollectionPath} subscription warning:`, err);
          liveLoaded = true;
          updateCombinedData();
        },
        {},
        userDb
      );
    } else {
      liveLoaded = true;
    }

    const adminDocsRef = collection(db, "users", currentUsername, "projects", actualProjectId, "db_collections", actualCollectionPath, "docs");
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
        console.warn(`Admin db ${actualCollectionPath} subscription warning:`, err);
        adminLoaded = true;
        updateCombinedData();
      }
    );

    return () => {
      unsubLive();
      unsubAdmin();
    };
  }, [userDb, currentUsername, actualProjectId, actualCollectionPath]);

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

  const formatCellValue = (val: any) => {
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
    documentsList.forEach((doc) => {
      Object.keys(doc).forEach(k => {
        if (k !== "id") keys.add(k);
      });
    });
    return Array.from(keys);
  }, [documentsList]);

  const formatColumnHeader = (key: string) => {
    return key.replace(/([A-Z])/g, " $1").replace(/^./, (str) => str.toUpperCase());
  };

  if (projectNotFound) {
    return <ProjectNotFound projectId={rawProjectId} />;
  }

  if (controllerNotFound) {
    return <ControllerNotFound controllerId={controllerSlug} projectId={rawProjectId} />;
  }

  if (isBaseUsersController) {
    return <UsersScreen controllerId={controllerSlug} controllerName={controllerName} collectionPath={actualCollectionPath} />;
  }

  if (isBaseOrdersController) {
    return <OrdersScreen controllerId={controllerSlug} controllerName={controllerName} collectionPath={actualCollectionPath} />;
  }

  if (isBaseBannersController) {
    return <BannersScreen controllerId={controllerSlug} controllerName={controllerName} collectionPath={actualCollectionPath} />;
  }

  if (isBaseProductsController) {
    return <ProductsScreen controllerId={controllerSlug} controllerName={controllerName} collectionPath={actualCollectionPath} />;
  }

  if (loading || dataLoading || !actualProjectId || !hasLoadedOnce || (documentsList.length > 0 && dynamicColumns.length === 0)) {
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

  return (
    <div className="space-y-8 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight capitalize">
            {displayName}
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Manage {displayName} data for project <span className="text-zinc-200 font-mono">{projectData?.projectName || rawProjectId}</span>.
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

        {documentsList.length === 0 ? (
          !hasLoadedOnce || dataLoading ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-xs text-zinc-500 animate-pulse">Loading records...</p>
            </div>
          ) : (
            <div className="py-16 text-center space-y-3 border border-dashed border-zinc-800 rounded-md">
              <Database className="w-12 h-12 mx-auto text-zinc-600 stroke-1" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">No records found</p>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  No records exist at collection path <code className="text-blue-400 font-mono">{controllerSlug}</code> yet.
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
                    <th key={col} className="py-3 px-4 border-r border-zinc-800 whitespace-nowrap">
                      {formatColumnHeader(col)}
                    </th>
                  ))}
                  <th className="py-3 px-4 w-24 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 text-xs font-mono">
                {documentsList.map((doc, index) => (
                  <tr key={doc.id} className="hover:bg-zinc-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-zinc-400 align-middle w-16 border-r border-zinc-800">
                      {index + 1}
                    </td>
                    {dynamicColumns.map((col) => {
                      const rawVal = doc[col];
                      const isImage = typeof rawVal === "string" && (rawVal.startsWith("http") || rawVal.startsWith("data:image/"));

                      return (
                        <td
                          key={col}
                          className="py-3.5 px-4 align-middle border-r border-zinc-800 whitespace-nowrap text-zinc-300 max-w-[200px] truncate"
                          title={String(rawVal ?? "")}
                        >
                          {isImage ? (
                            <img src={rawVal} alt={col} className="w-8 h-8 rounded-md object-cover border border-zinc-700" />
                          ) : (
                            formatCellValue(rawVal)
                          )}
                        </td>
                      );
                    })}
                    <td className="py-3.5 px-4 align-middle text-center">
                      <button
                        onClick={() => alert("Detailed view coming soon!")}
                        className="p-1.5 rounded-md bg-zinc-900/80 border border-zinc-800 hover:border-zinc-600 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer inline-flex items-center justify-center shadow-sm"
                        title="View details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}


import { db } from "@/lib/firebase";
import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  limit,
  orderBy,
  QueryConstraint,
  DocumentData,
  QuerySnapshot,
  Unsubscribe,
  Firestore,
} from "firebase/firestore";
import { getAvatarUrl } from "./UrlDetector";

export { getAvatarUrl };

export interface UserDataRow {
  id: string;
  [key: string]: any;
}

export interface UserFetchOptions {
  limitCount?: number;
  orderByField?: string;
  orderDirection?: "asc" | "desc";
  useCollectionGroup?: boolean;
  onUserAdded?: (user: UserDataRow) => void;
  onUserDeleted?: (user: UserDataRow) => void;
}

/**
 * Sanitizes and parses a raw Firestore user path into clean segments.
 */
export function parseUserPath(rawPath: string): string[] {
  if (!rawPath) return [];
  return rawPath
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .filter((segment) => segment.length > 0);
}

/**
 * Helper to build a Firestore CollectionReference or DocumentReference from path segments using userDb or default db.
 */
export function resolveUserPathReference(rawPath: string, userDb?: Firestore | null) {
  const targetDb = userDb || db;
  const segments = parseUserPath(rawPath);
  if (segments.length === 0) {
    throw new Error("Invalid empty Firestore user path.");
  }

  // Odd number of segments (1, 3, 5...) points to a Collection / Subcollection
  if (segments.length % 2 === 1) {
    const firstSegment = segments[0];
    const restSegments = segments.slice(1);
    // @ts-ignore
    return { type: "collection" as const, ref: collection(targetDb, firstSegment, ...restSegments) };
  }

  // Even number of segments (2, 4, 6...) points to a Document
  const firstSegment = segments[0];
  const restSegments = segments.slice(1);
  // @ts-ignore
  return { type: "document" as const, ref: doc(targetDb, firstSegment, ...restSegments) };
}

/**
 * Formats Firestore errors into clear, meaningful, and polite notices for the user.
 */
export function formatFirestoreError(err: any, defaultMsg: string): string {
  const msg = err?.message || String(err || "");
  if (msg.includes("permissions") || msg.includes("permission-denied") || msg.includes("Missing or insufficient")) {
    return "Database Access Notice: Firebase reports missing or insufficient permissions for this operation. Please verify that your Firestore Security Rules permit read/write access to this collection path.";
  }
  return msg || defaultMsg;
}

/**
 * Fetches real Firestore user data from any user database path using userDb or default db.
 */
export async function fetchUserData(
  rawPath: string,
  options: UserFetchOptions = {},
  userDb?: Firestore | null
): Promise<UserDataRow[]> {
  const cleanPath = rawPath?.trim();
  if (!cleanPath) return [];

  const targetDb = userDb || db;

  try {
    if (options.useCollectionGroup) {
      const segments = parseUserPath(cleanPath);
      const targetCollectionName = segments[segments.length - 1];
      if (!targetCollectionName) return [];

      const constraints: QueryConstraint[] = [];
      if (options.orderByField) {
        constraints.push(orderBy(options.orderByField, options.orderDirection || "asc"));
      }
      if (options.limitCount && options.limitCount > 0) {
        constraints.push(limit(options.limitCount));
      }

      const q = query(collectionGroup(targetDb, targetCollectionName), ...constraints);
      const snapshot = await getDocs(q);
      const results: UserDataRow[] = [];
      snapshot.forEach((docSnap) => {
        results.push({
          id: docSnap.id,
          ...docSnap.data(),
        });
      });
      return results;
    }

    const pathRef = resolveUserPathReference(cleanPath, targetDb);

    if (pathRef.type === "document") {
      const docSnap = await getDoc(pathRef.ref);
      if (docSnap.exists()) {
        return [{ id: docSnap.id, ...docSnap.data() }];
      }
      return [];
    }

    const constraints: QueryConstraint[] = [];
    if (options.orderByField) {
      constraints.push(orderBy(options.orderByField, options.orderDirection || "asc"));
    }
    if (options.limitCount && options.limitCount > 0) {
      constraints.push(limit(options.limitCount));
    }

    const q = query(pathRef.ref, ...constraints);
    const snapshot = await getDocs(q);
    const results: UserDataRow[] = [];
    snapshot.forEach((docSnap) => {
      results.push({
        id: docSnap.id,
        ...docSnap.data(),
      });
    });

    return results;
  } catch (error) {
    console.error(`[fetchUserData] Error reading user path "${rawPath}":`, error);
    throw new Error(formatFirestoreError(error, "Failed to fetch user data."));
  }
}

/**
 * Subscribes in real-time to any Firestore user collection or document path using userDb or default db.
 */
export function subscribeToUserData(
  rawPath: string,
  onData: (data: UserDataRow[]) => void,
  onError?: (error: Error) => void,
  options: UserFetchOptions = {},
  userDb?: Firestore | null
): Unsubscribe {
  const cleanPath = rawPath?.trim();
  if (!cleanPath) {
    onData([]);
    return () => {};
  }

  const targetDb = userDb || db;

  try {
    if (options.useCollectionGroup) {
      const segments = parseUserPath(cleanPath);
      const targetCollectionName = segments[segments.length - 1];
      if (!targetCollectionName) {
        onData([]);
        return () => {};
      }

      const constraints: QueryConstraint[] = [];
      if (options.orderByField) {
        constraints.push(orderBy(options.orderByField, options.orderDirection || "asc"));
      }
      if (options.limitCount && options.limitCount > 0) {
        constraints.push(limit(options.limitCount));
      }

      let isInitialGroup = true;
      const q = query(collectionGroup(targetDb, targetCollectionName), ...constraints);
      return onSnapshot(
        q,
        (snapshot: QuerySnapshot<DocumentData>) => {
          const results: UserDataRow[] = [];
          snapshot.forEach((docSnap) => {
            results.push({
              id: docSnap.id,
              ...docSnap.data(),
            });
          });

          if (isInitialGroup) {
            isInitialGroup = false;
          } else {
            snapshot.docChanges().forEach((change) => {
              if (change.type === "added" && options.onUserAdded) {
                options.onUserAdded({
                  id: change.doc.id,
                  ...change.doc.data(),
                });
              } else if (change.type === "removed" && options.onUserDeleted) {
                options.onUserDeleted({
                  id: change.doc.id,
                  ...change.doc.data(),
                });
              }
            });
          }

          onData(results);
        },
        (err: Error) => {
          console.error(`[subscribeToUserData] Group error for "${rawPath}":`, err);
          if (onError) onError(new Error(formatFirestoreError(err, "Subscription error.")));
        }
      );
    }

    const pathRef = resolveUserPathReference(cleanPath, targetDb);

    if (pathRef.type === "document") {
      return onSnapshot(
        pathRef.ref,
        (docSnap) => {
          if (docSnap.exists()) {
            onData([{ id: docSnap.id, ...docSnap.data() }]);
          } else {
            onData([]);
          }
        },
        (err: Error) => {
          console.error(`[subscribeToUserData] Doc error for "${rawPath}":`, err);
          if (onError) onError(new Error(formatFirestoreError(err, "Subscription error.")));
        }
      );
    }

    const constraints: QueryConstraint[] = [];
    if (options.orderByField) {
      constraints.push(orderBy(options.orderByField, options.orderDirection || "asc"));
    }
    if (options.limitCount && options.limitCount > 0) {
      constraints.push(limit(options.limitCount));
    }

    let isInitialCollection = true;
    const q = query(pathRef.ref, ...constraints);
    return onSnapshot(
      q,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const results: UserDataRow[] = [];
        snapshot.forEach((docSnap) => {
          results.push({
            id: docSnap.id,
            ...docSnap.data(),
          });
        });

        if (isInitialCollection) {
          isInitialCollection = false;
        } else {
          snapshot.docChanges().forEach((change) => {
            if (change.type === "added" && options.onUserAdded) {
              options.onUserAdded({
                id: change.doc.id,
                ...change.doc.data(),
              });
            } else if (change.type === "removed" && options.onUserDeleted) {
              options.onUserDeleted({
                id: change.doc.id,
                ...change.doc.data(),
              });
            }
          });
        }

        onData(results);
      },
      (err: Error) => {
        console.error(`[subscribeToUserData] Collection error for "${rawPath}":`, err);
        if (onError) onError(new Error(formatFirestoreError(err, "Subscription error.")));
      }
    );
  } catch (error: any) {
    console.error(`[subscribeToUserData] Subscription setup error for "${rawPath}":`, error);
    if (onError) onError(new Error(formatFirestoreError(error, "Subscription setup error.")))
    return () => {};
  }
}

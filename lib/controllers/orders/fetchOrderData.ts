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

export interface OrderDataRow {
  id: string;
  [key: string]: any;
}

export interface OrderFetchOptions {
  limitCount?: number;
  orderByField?: string;
  orderDirection?: "asc" | "desc";
  useCollectionGroup?: boolean;
}

/**
 * Sanitizes and parses a raw Firestore order path into clean segments.
 */
export function parseOrderPath(rawPath: string): string[] {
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
export function resolveOrderPathReference(rawPath: string, userDb?: Firestore | null) {
  const targetDb = userDb || db;
  const segments = parseOrderPath(rawPath);
  if (segments.length === 0) {
    throw new Error("Invalid empty Firestore order path.");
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
 * Fetches real Firestore order data from any user database path using userDb or default db.
 */
export async function fetchOrderData(
  rawPath: string,
  options: OrderFetchOptions = {},
  userDb?: Firestore | null
): Promise<OrderDataRow[]> {
  const cleanPath = rawPath?.trim();
  if (!cleanPath) return [];

  const targetDb = userDb || db;

  try {
    if (options.useCollectionGroup) {
      const segments = parseOrderPath(cleanPath);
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
      const results: OrderDataRow[] = [];
      snapshot.forEach((docSnap) => {
        results.push({
          id: docSnap.id,
          ...docSnap.data(),
        });
      });
      return results;
    }

    const pathRef = resolveOrderPathReference(cleanPath, targetDb);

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
    const results: OrderDataRow[] = [];
    snapshot.forEach((docSnap) => {
      results.push({
        id: docSnap.id,
        ...docSnap.data(),
      });
    });

    return results;
  } catch (error) {
    console.error(`[fetchOrderData] Error reading order path "${rawPath}":`, error);
    throw new Error(formatFirestoreError(error, "Failed to fetch order data."));
  }
}

/**
 * Subscribes in real-time to any Firestore order collection or document path using userDb or default db.
 */
export function subscribeToOrderData(
  rawPath: string,
  onData: (data: OrderDataRow[]) => void,
  onError?: (error: Error) => void,
  options: OrderFetchOptions = {},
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
      const segments = parseOrderPath(cleanPath);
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

      const q = query(collectionGroup(targetDb, targetCollectionName), ...constraints);
      return onSnapshot(
        q,
        (snapshot: QuerySnapshot<DocumentData>) => {
          const results: OrderDataRow[] = [];
          snapshot.forEach((docSnap) => {
            results.push({
              id: docSnap.id,
              ...docSnap.data(),
            });
          });
          onData(results);
        },
        (err: Error) => {
          console.error(`[subscribeToOrderData] Group error for "${rawPath}":`, err);
          if (onError) onError(new Error(formatFirestoreError(err, "Subscription error.")));
        }
      );
    }

    const pathRef = resolveOrderPathReference(cleanPath, targetDb);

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
          console.error(`[subscribeToOrderData] Doc error for "${rawPath}":`, err);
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

    const q = query(pathRef.ref, ...constraints);
    return onSnapshot(
      q,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const results: OrderDataRow[] = [];
        snapshot.forEach((docSnap) => {
          results.push({
            id: docSnap.id,
            ...docSnap.data(),
          });
        });
        onData(results);
      },
      (err: Error) => {
        console.error(`[subscribeToOrderData] Collection error for "${rawPath}":`, err);
        if (onError) onError(new Error(formatFirestoreError(err, "Subscription error.")));
      }
    );
  } catch (error: any) {
    console.error(`[subscribeToOrderData] Subscription setup error for "${rawPath}":`, error);
    if (onError) onError(new Error(formatFirestoreError(error, "Subscription setup error.")));
    return () => {};
  }
}

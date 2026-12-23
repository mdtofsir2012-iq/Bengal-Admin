import { db } from "@/lib/firebase";
import { collection, getDocs, Firestore } from "firebase/firestore";

export interface FetchCustomerProfileOptions {
  order: Record<string, any> | null;
  userDb?: Firestore | null;
  currentUsername?: string;
  rawProjectId?: string;
}

export interface CustomerProfileResult {
  profile: Record<string, any>;
  matchedDocs: Record<string, any>[];
  hasSyncedFromUserDb: boolean;
  searchedPaths: string[];
}

/**
 * Robustly extracts the primary email address from an order object.
 * Checks explicit field names first, then scans values for valid email patterns.
 */
export function extractEmailFromOrder(order: Record<string, any> | null): string {
  if (!order) return "";

  const explicitKeys = [
    "customerEmail",
    "customer_email",
    "userEmail",
    "user_email",
    "email",
    "mail",
    "clientEmail",
    "client_email",
    "buyerEmail",
    "buyer_email",
    "purchaserEmail",
    "purchaser_email",
    "emailAddress",
    "email_address",
  ];

  for (const key of explicitKeys) {
    const val = order[key];
    if (val && typeof val === "string" && val.includes("@") && val.includes(".")) {
      return val.trim();
    }
  }

  // Fallback scan across all values for an email pattern
  const found = Object.values(order).find(
    (v) => typeof v === "string" && v.includes("@") && v.includes(".") && !v.includes(" ")
  );

  return typeof found === "string" ? found.trim() : "";
}

/**
 * Robustly extracts the user/customer identifier from an order object.
 */
export function extractUserIdFromOrder(order: Record<string, any> | null): string {
  if (!order) return "";

  const explicitKeys = [
    "userId",
    "user_id",
    "customerId",
    "customer_id",
    "clientId",
    "client_id",
    "uid",
    "user_uid",
    "customer_uid",
    "username",
  ];

  for (const key of explicitKeys) {
    const val = order[key];
    if (val !== undefined && val !== null && val !== "") {
      return String(val).trim();
    }
  }

  return "";
}

/**
 * Dynamic Multi-Controller Customer Profile Fetcher.
 * Automatically discovers all configured User-type collection paths for the project,
 * queries live userDb and central admin DB across all paths for matching email or UID,
 * and consolidates common & uncommon profile fields into a unified customer profile.
 */
export async function fetchCustomerProfileData({
  order,
  userDb,
  currentUsername,
  rawProjectId,
}: FetchCustomerProfileOptions): Promise<CustomerProfileResult> {
  if (!order) {
    return {
      profile: {},
      matchedDocs: [],
      hasSyncedFromUserDb: false,
      searchedPaths: [],
    };
  }

  const targetEmail = extractEmailFromOrder(order).toLowerCase();
  const targetUid = extractUserIdFromOrder(order).toLowerCase();

  const candidatePaths = new Set<string>();
  candidatePaths.add("users"); // Default fallback collection path

  // 1. Discover all configured controller collection paths for this project
  if (currentUsername && rawProjectId) {
    try {
      const controllerCollRef = collection(db, "users", currentUsername, "projects", rawProjectId, "controller");
      const controllerSnap = await getDocs(controllerCollRef);
      controllerSnap.forEach((docSnap) => {
        const data = docSnap.data();
        const pathVal = (data.path || docSnap.id || "").trim().replace(/^\/+/, "");
        const nameLower = (data.name || "").toLowerCase();
        const pathLower = pathVal.toLowerCase();
        const idLower = (data.id || "").toLowerCase();

        const isUserRelated =
          idLower.includes("user") ||
          idLower.includes("customer") ||
          idLower.includes("client") ||
          idLower.includes("member") ||
          idLower.includes("account") ||
          nameLower.includes("user") ||
          nameLower.includes("customer") ||
          nameLower.includes("client") ||
          nameLower.includes("member") ||
          nameLower.includes("account") ||
          pathLower.includes("user") ||
          pathLower.includes("customer") ||
          pathLower.includes("client") ||
          pathLower.includes("member") ||
          pathLower.includes("account");

        if (isUserRelated && pathVal) {
          candidatePaths.add(pathVal);
        }
      });
    } catch (err) {
      console.warn("[fetchCustomerProfileData] Notice: Controllers lookup warning:", err);
    }
  }

  const pathsToSearch = Array.from(candidatePaths);
  const matchedDocs: Record<string, any>[] = [];
  let hasSyncedFromUserDb = false;

  // 2. Iterate through all candidate user collection paths
  for (const currentPath of pathsToSearch) {
    // Search in live userDb
    if (userDb) {
      try {
        const liveCollRef = collection(userDb, currentPath);
        const snap = await getDocs(liveCollRef);
        snap.forEach((d) => {
          const data = d.data();
          const docId = d.id.toLowerCase();
          const dEmail = (
            data.email ||
            data.userEmail ||
            data.customerEmail ||
            data.mail ||
            data.clientEmail ||
            ""
          ).toString().toLowerCase();
          const dUid = (data.uid || data.userId || data.customerId || data.id || "").toString().toLowerCase();

          if (
            (targetEmail && dEmail === targetEmail) ||
            (targetUid && (docId === targetUid || dUid === targetUid))
          ) {
            matchedDocs.push({ id: d.id, _collectionPath: currentPath, ...data });
            hasSyncedFromUserDb = true;
          }
        });
      } catch (err) {
        console.warn(`[fetchCustomerProfileData] Notice: Live userDb lookup warning for "${currentPath}":`, err);
      }
    }

    // Search in admin central db
    if (currentUsername && rawProjectId) {
      try {
        const adminUsersRef = collection(
          db,
          "users",
          currentUsername,
          "projects",
          rawProjectId,
          "db_collections",
          currentPath,
          "docs"
        );
        const adminSnap = await getDocs(adminUsersRef);
        adminSnap.forEach((d) => {
          const data = d.data();
          const docId = d.id.toLowerCase();
          const dEmail = (
            data.email ||
            data.userEmail ||
            data.customerEmail ||
            data.mail ||
            data.clientEmail ||
            ""
          ).toString().toLowerCase();
          const dUid = (data.uid || data.userId || data.customerId || data.id || "").toString().toLowerCase();

          if (
            (targetEmail && dEmail === targetEmail) ||
            (targetUid && (docId === targetUid || dUid === targetUid))
          ) {
            const exists = matchedDocs.some(
              (m) => m.id === d.id && m._collectionPath === currentPath
            );
            if (!exists) {
              matchedDocs.push({ id: d.id, _collectionPath: currentPath, ...data });
            }
          }
        });
      } catch (err) {
        console.warn(`[fetchCustomerProfileData] Notice: Admin db lookup warning for "${currentPath}":`, err);
      }
    }
  }

  // 3. Consolidate profile details: Common info updated once, all uncommon properties preserved
  const consolidatedProfile: Record<string, any> = { ...order };
  matchedDocs.forEach((docItem) => {
    Object.entries(docItem).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") {
        if (consolidatedProfile[k] === undefined || consolidatedProfile[k] === null || consolidatedProfile[k] === "") {
          consolidatedProfile[k] = v;
        }
      }
    });
  });

  return {
    profile: consolidatedProfile,
    matchedDocs,
    hasSyncedFromUserDb,
    searchedPaths: pathsToSearch,
  };
}

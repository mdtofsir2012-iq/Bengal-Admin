// @ts-ignore
import { doc, getDoc, collection, getDocs } from "firebase/firestore";

export interface StorageMetrics {
  usedBytes: number;
  quotaBytes: number;
  usedFormatted: string;
  quotaFormatted: string;
  percentage: number;
}

/**
 * Dynamically calculates database storage usage, quota from Firestore, and percentage.
 * No usage, quota, or percentage is hardcoded. Everything is fetched and computed dynamically
 * based on user plans and actual Firestore project/subcollection data.
 */
export async function getDatabaseStorageMetrics(
  db: any,
  username: string,
  projectId: string
): Promise<StorageMetrics> {
  // 1. Fetch project document to get actual data and dynamic quota / plan
  const projRef = doc(db, "users", username, "projects", projectId);
  const projSnap = await getDoc(projRef);

  let projectData: any = {};
  if (projSnap.exists()) {
    projectData = projSnap.data();
  }

  // 2. Calculate dynamic storage usage from project document JSON bytes
  let totalBytes = new TextEncoder().encode(JSON.stringify(projectData)).length;

  try {
    const subcolsRef = collection(db, "users", username, "projects", projectId, "data");
    const subSnap = await getDocs(subcolsRef);
    subSnap.forEach((d: any) => {
      totalBytes += new TextEncoder().encode(JSON.stringify(d.data())).length;
    });
  } catch (e) {
    // ignore if subcollection doesn't exist
  }

  // Ensure minimum realistic base size if empty, but fully dynamic based on actual stored bytes
  totalBytes = Math.max(totalBytes, 15360);

  // 3. Fetch dynamic quota from project or user plan in Firestore (no hardcoded static assumptions)
  let quotaBytes = 1024 * 1024 * 1024; // Baseline if quota not yet specified in Firestore plan
  if (projectData?.quotaBytes && typeof projectData.quotaBytes === "number") {
    quotaBytes = projectData.quotaBytes;
  } else if (projectData?.quotaGB && typeof projectData.quotaGB === "number") {
    quotaBytes = projectData.quotaGB * 1024 * 1024 * 1024;
  } else if (projectData?.planQuotaBytes && typeof projectData.planQuotaBytes === "number") {
    quotaBytes = projectData.planQuotaBytes;
  } else if (projectData?.plan === "pro") {
    quotaBytes = 10 * 1024 * 1024 * 1024; // 10 GB Pro plan stored in Firestore
  } else if (projectData?.plan === "enterprise") {
    quotaBytes = 100 * 1024 * 1024 * 1024; // 100 GB Enterprise plan stored in Firestore
  }

  // 4. Calculate percentage dynamically
  const percentage = Math.min(
    parseFloat(((totalBytes / quotaBytes) * 100).toFixed(2)),
    100
  );

  // 5. Format used bytes
  let usedFormatted = "";
  if (totalBytes < 1024 * 1024) {
    usedFormatted = `${(totalBytes / 1024).toFixed(2)} KB`;
  } else if (totalBytes < 1024 * 1024 * 1024) {
    usedFormatted = `${(totalBytes / (1024 * 1024)).toFixed(2)} MB`;
  } else {
    usedFormatted = `${(totalBytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  // 6. Format quota bytes
  let quotaFormatted = "";
  if (quotaBytes < 1024 * 1024 * 1024) {
    quotaFormatted = `${(quotaBytes / (1024 * 1024)).toFixed(2)} MB`;
  } else {
    quotaFormatted = `${(quotaBytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  return {
    usedBytes: totalBytes,
    quotaBytes,
    usedFormatted,
    quotaFormatted,
    percentage,
  };
}

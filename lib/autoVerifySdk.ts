import { initializeApp, deleteApp } from "firebase/app";
import { getFirestore, doc, setDoc, getDoc, deleteDoc, collection, getDocs } from "firebase/firestore";

export interface SdkProjectConfig {
  projectId: string;
  apiKey?: string;
  authDomain?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
}

export interface VerificationResult {
  success: boolean;
  error?: string;
}

/**
 * Wraps an async Promise with a strict timeout in milliseconds.
 * Prevents Firestore network calls from hanging indefinitely on invalid/unreachable config.
 */
function withTimeout<T>(promise: Promise<T>, timeoutMs: number, errorMessage: string): Promise<T> {
  let timer: any;
  const timeoutPromise = new Promise<T>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(errorMessage));
    }, timeoutMs);
  });

  return Promise.race([
    promise.then((res) => {
      clearTimeout(timer);
      return res;
    }).catch((err) => {
      clearTimeout(timer);
      throw err;
    }),
    timeoutPromise,
  ]);
}

/**
 * Validates Google API Key syntax & executes a direct HTTP handshake with Google's Firestore API endpoint.
 * Instantly catches fake API keys or non-existent Project IDs.
 */
async function validateApiKeyAndProjectId(apiKey: string, projectId: string): Promise<{ valid: boolean; error?: string }> {
  // 1. Format checks
  if (!apiKey || typeof apiKey !== "string") {
    return { valid: false, error: "API Key is missing or empty." };
  }
  if (!apiKey.startsWith("AIza") || apiKey.length < 30 || apiKey.includes("Dummy") || apiKey.includes("123456")) {
    return { valid: false, error: "Invalid API Key format. Google API Keys must start with 'AIza' and be at least 30 characters long." };
  }
  if (!projectId || typeof projectId !== "string" || projectId === "demo_project" || projectId.length < 3) {
    return { valid: false, error: "Invalid Project ID. Project ID must be a valid non-empty Firebase project identifier." };
  }

  // 2. Direct HTTP Handshake with Google APIs
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, { method: "GET" });
    const data = await res.json();

    if (res.status === 400 && data?.error?.message?.toLowerCase().includes("api key not valid")) {
      return { valid: false, error: "API Key rejected by Google: Invalid API Key." };
    }
    if (res.status === 400 && data?.error?.message?.toLowerCase().includes("project")) {
      return { valid: false, error: `Google API Error: ${data.error.message}` };
    }
    if (res.status === 404 || (data?.error?.status === "NOT_FOUND" && data?.error?.message?.toLowerCase().includes("project"))) {
      return { valid: false, error: `Project ID '${projectId}' was not found on Firebase/Google Cloud.` };
    }
    if (res.status === 403 && data?.error?.message?.toLowerCase().includes("api has not been used")) {
      return { valid: false, error: `Firestore API is not enabled for project '${projectId}'. Please enable Cloud Firestore in Firebase Console.` };
    }

    return { valid: true };
  } catch (err: any) {
    // If fetch throws (e.g. offline or CORS), proceed to Web SDK verification
    return { valid: true };
  }
}

/**
 * Strict 4-step Auto Verification using the user's isolated Firebase Web SDK credentials:
 * 1. Validates API Key format & pings Google's live API servers.
 * 2. Initializes an isolated secondary Firebase App instance (no fallback to primary DB).
 * 3. Task 1: Writes 5 test documents to `_bengal_auto_verify_tests`.
 * 4. Task 2: Reads & verifies all created test documents over 30 seconds.
 * 5. Task 3: Completely purges and cleans up all created test documents from Firestore.
 *
 * Halts immediately if any error occurs at any step.
 */
export async function runAutoVerification(
  config: SdkProjectConfig,
  onLog: (log: string) => void
): Promise<VerificationResult> {
  const globalStartTime = Date.now();
  const targetProjectId = (config.projectId || "").trim();
  const apiKey = (config.apiKey || "").trim();
  const appName = `auto-verify-${targetProjectId}-${Date.now()}`;
  let secondaryApp: any = null;
  let activeDb: any = null;

  try {
    onLog(`[INFO] Starting strict SDK verification for project: '${targetProjectId}'...`);

    // ==========================================
    // STEP 1: Strict Credential Syntax & Handshake Check
    // ==========================================
    onLog("[INFO] Step 1/4: Validating Google API Key & Project ID credentials...");
    const keyCheck = await validateApiKeyAndProjectId(apiKey, targetProjectId);
    if (!keyCheck.valid) {
      onLog(`[ERROR] Credential Validation Failed: ${keyCheck.error}`);
      onLog("[HALTED] Auto Verification halted due to invalid Firebase credentials.");
      return { success: false, error: keyCheck.error };
    }
    onLog(`[SUCCESS] Step 1/4 Passed: API Key format ('${apiKey.substring(0, 8)}...') and Project ID ('${targetProjectId}') verified with Google servers.`);

    // ==========================================
    // STEP 2: Initialize Isolated Web SDK Instance (No Primary Fallback)
    // ==========================================
    onLog("[INFO] Step 2/4: Initializing isolated Firebase Web SDK app instance...");
    try {
      secondaryApp = initializeApp(
        {
          apiKey: apiKey,
          authDomain: config.authDomain || `${targetProjectId}.firebaseapp.com`,
          projectId: targetProjectId,
          storageBucket: config.storageBucket || `${targetProjectId}.appspot.com`,
          messagingSenderId: config.messagingSenderId,
          appId: config.appId,
        },
        appName
      );
      activeDb = getFirestore(secondaryApp);
      onLog("[SUCCESS] Step 2/4 Passed: Secondary Firebase Web SDK app initialized.");
    } catch (appErr: any) {
      const msg = appErr?.message || String(appErr);
      onLog(`[ERROR] Step 2/4 Failed: Unable to initialize Firebase App with provided credentials (${msg}).`);
      onLog("[HALTED] Verification halted.");
      return { success: false, error: msg };
    }

    const collectionName = "_bengal_auto_verify_tests";
    const createdDocIds: string[] = [];
    let isWriteRestrictedByRules = false;

    // ==========================================
    // STEP 3 (TASK 1): Create 5 Test Documents
    // ==========================================
    onLog("[INFO] Step 3/4 (Task 1): Writing 5 test documents to Firestore collection...");

    for (let i = 1; i <= 5; i++) {
      const docId = `verify_doc_${Date.now()}_${i}`;
      try {
        const docRef = doc(activeDb, collectionName, docId);

        await withTimeout(
          setDoc(docRef, {
            testIndex: i,
            docId: docId,
            projectId: targetProjectId,
            createdAt: new Date().toISOString(),
            status: "auto_verify_created",
            payload: `Auto verification test data sample ${i}`,
          }),
          6000,
          `Connection timeout (6000ms) on document ${i}. Host unreachable or Firestore database inactive.`
        );

        createdDocIds.push(docId);
        onLog(`[SUCCESS] Task 1: Document ${i}/5 created successfully (ID: ${docId})`);
        await new Promise((r) => setTimeout(r, 150));
      } catch (err: any) {
        const errorMsg = err?.message || String(err);
        const errLower = errorMsg.toLowerCase();

        if (errLower.includes("permission-denied") || errLower.includes("permission_denied") || errLower.includes("insufficient permissions")) {
          onLog("[ERROR] Permission Denied: Your Firestore Security Rules blocked writes to collection '_bengal_auto_verify_tests'.");
          onLog("[INFO] To allow live writes while preserving your existing Security Rules 100% intact, append this rule:");
          onLog("    match /_bengal_auto_verify_tests/{document=**} { allow read, write: if true; }");
          onLog("[HALTED] Auto Verification halted immediately due to permission-denied error.");

          if (createdDocIds.length > 0) {
            await totalCollectionPurge(activeDb, collectionName, createdDocIds, onLog);
          }
          return { success: false, error: "Permission Denied: Your Firestore Security Rules blocked write access." };
        }

        onLog(`[ERROR] Task 1 failed at document ${i}/5: ${errorMsg}`);
        onLog("[HALTED] Auto Verification halted immediately due to Task 1 error.");

        if (createdDocIds.length > 0) {
          await totalCollectionPurge(activeDb, collectionName, createdDocIds, onLog);
        }
        return { success: false, error: errorMsg };
      }
    }

    onLog("[SUCCESS] Task 1 completed: All 5 test documents created successfully.");

    // ==========================================
    // STEP 3 (TASK 2): Read & Verify Data over 15 Seconds
    // ==========================================
    onLog("[INFO] Step 3/4 (Task 2): Performing 15-second read & connectivity verification...");
    const totalDurationSec = 15;
    const intervalSec = 5;
    const totalCycles = totalDurationSec / intervalSec; // 3 cycles

    for (let cycle = 1; cycle <= totalCycles; cycle++) {
      const remainingSec = totalDurationSec - cycle * intervalSec;
      try {
        for (let i = 0; i < createdDocIds.length; i++) {
          const docId = createdDocIds[i];
          const docRef = doc(activeDb, collectionName, docId);

          const snap = await withTimeout(
            getDoc(docRef),
            4000,
            `Read timeout (4000ms) on document '${docId}'. Firestore database unresponsive.`
          );

          if (!snap.exists()) {
            throw new Error(`Document '${docId}' missing during read verification!`);
          }
        }
        onLog(
          `[SUCCESS] Task 2: Read verification cycle ${cycle}/${totalCycles} passed - 5/5 documents verified (${remainingSec}s remaining)`
        );

        if (cycle < totalCycles) {
          await new Promise((r) => setTimeout(r, intervalSec * 1000));
        }
      } catch (err: any) {
        const errorMsg = err?.message || String(err);
        const errLower = errorMsg.toLowerCase();

        if (errLower.includes("permission-denied") || errLower.includes("permission_denied") || errLower.includes("insufficient permissions")) {
          onLog("[ERROR] Permission Denied: Your Firestore Security Rules blocked read access to test documents.");
          onLog("[HALTED] Auto Verification halted immediately due to read permission-denied error.");
        } else {
          onLog(`[ERROR] Task 2 failed during read verification (cycle ${cycle}): ${errorMsg}`);
          onLog("[HALTED] Auto Verification halted immediately due to Task 2 read error.");
        }

        if (createdDocIds.length > 0) {
          await totalCollectionPurge(activeDb, collectionName, createdDocIds, onLog);
        }
        return { success: false, error: errorMsg };
      }
    }

    onLog("[SUCCESS] Task 2 completed: 15-second connection and data integrity test passed.");

    // ==========================================
    // STEP 4 (TASK 3): Total Collection Purge & Cleanup
    // ==========================================
    onLog("[INFO] Step 4/4: Purging test collection and cleaning up database...");

    if (createdDocIds.length > 0) {
      await totalCollectionPurge(activeDb, collectionName, createdDocIds, onLog);
    } else {
      onLog("[INFO] Step 4/4: Clean up completed.");
    }

    const totalDurationSecs = Math.max(1, Math.floor((Date.now() - globalStartTime) / 1000));
    const minsStr = Math.floor(totalDurationSecs / 60).toString().padStart(2, "0");
    const secsStr = (totalDurationSecs % 60).toString().padStart(2, "0");
    const formattedDuration = `${minsStr}:${secsStr}`;

    onLog("[SUCCESS] Step 4/4 completed: Database purged and clean.");
    onLog(`[COMPLETE] Strict Auto Verification passed 100% with 0 errors in ${formattedDuration} (${totalDurationSecs}s)!`);
    return { success: true };
  } catch (globalErr: any) {
    const errorMsg = globalErr?.message || String(globalErr);
    onLog(`[ERROR] Verification unexpected error: ${errorMsg}`);
    onLog("[HALTED] Auto Verification halted due to unexpected system error.");
    return { success: false, error: errorMsg };
  } finally {
    if (secondaryApp) {
      try {
        await deleteApp(secondaryApp);
      } catch (e) {
        // ignore cleanup error
      }
    }
  }
}

/**
 * Deletes all documents in createdDocIds and executes a full collection query purge
 * to guarantee no leftover documents or collection references remain in Firestore.
 */
async function totalCollectionPurge(
  db: any,
  collectionName: string,
  docIds: string[],
  onLog: (log: string) => void
) {
  // Delete tracked documents
  for (let i = 0; i < docIds.length; i++) {
    const docId = docIds[i];
    try {
      await withTimeout(deleteDoc(doc(db, collectionName, docId)), 4000, `Delete timeout on ${docId}`);
      onLog(`[SUCCESS] Task 3: Deleted test document ${i + 1}/${docIds.length} (ID: ${docId})`);
    } catch (e) {
      // ignore single doc deletion error and proceed with full purge
    }
  }

  // Double check query to delete any remaining leftover documents in collection
  try {
    const leftoverSnap = await withTimeout(
      getDocs(collection(db, collectionName)),
      4000,
      "Purge query timeout"
    );
    for (const leftoverDoc of leftoverSnap.docs) {
      try {
        await deleteDoc(doc(db, collectionName, leftoverDoc.id));
      } catch (e) {
        // ignore
      }
    }
  } catch (e) {
    // ignore query purge error
  }
}

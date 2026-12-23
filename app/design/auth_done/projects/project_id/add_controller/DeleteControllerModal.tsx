"use client";

import React, { useState, useEffect } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { doc, deleteDoc, collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface DeleteControllerModalProps {
  isOpen: boolean;
  onClose: () => void;
  presetPath: string | null;
  presetName: string;
  username: string;
  projectId: string;
  onSuccess?: () => void;
}

export default function DeleteControllerModal({
  isOpen,
  onClose,
  presetPath,
  presetName,
  username,
  projectId,
  onSuccess,
}: DeleteControllerModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmText, setConfirmText] = useState("");

  useEffect(() => {
    if (isOpen) {
      setShow(true);
      setErrorMsg("");
      setConfirmText("");
      const timer = setTimeout(() => setAnimateIn(true), 20);
      return () => clearTimeout(timer);
    } else {
      setAnimateIn(false);
      const timer = setTimeout(() => setShow(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  if (!show || !presetPath) return null;

  const handleDelete = async () => {
    if (confirmText.toLowerCase() !== presetPath.toLowerCase()) {
      setErrorMsg(`Please type '${presetPath}' to confirm.`);
      return;
    }

    setIsDeleting(true);
    setErrorMsg("");

    try {
      const controllerCollRef = collection(db, "users", username, "projects", projectId, "controller");

      // 1. Try deleting by direct document ID (presetPath)
      const directRef = doc(controllerCollRef, presetPath);
      await deleteDoc(directRef).catch(() => {});

      // 2. Try deleting by query where path == presetPath (for controllers created via addDoc auto-ID)
      const qPath = query(controllerCollRef, where("path", "==", presetPath));
      const snapPath = await getDocs(qPath);
      const deletePromises: Promise<void>[] = [];
      snapPath.forEach((d) => {
        deletePromises.push(deleteDoc(d.ref).catch(() => {}));
      });

      // 3. Try deleting by query where id == presetPath
      const qId = query(controllerCollRef, where("id", "==", presetPath));
      const snapId = await getDocs(qId);
      snapId.forEach((d) => {
        deletePromises.push(deleteDoc(d.ref).catch(() => {}));
      });

      await Promise.all(deletePromises);

      // 4. Fallback preset_ prefix
      const oldControllerRef = doc(controllerCollRef, "preset_" + presetPath);
      await deleteDoc(oldControllerRef).catch(() => {});

      if (onSuccess) onSuccess();
      onClose();
    } catch (error: any) {
      console.error("Error deleting controller:", error);
      setErrorMsg("Failed to delete controller. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm transition-opacity duration-300 ease-in-out ${
        animateIn ? "opacity-100" : "opacity-0"
      }`}
      onClick={onClose}
    >
      <div
        className={`relative w-[92%] max-w-md bg-zinc-900 border border-red-900/50 rounded-xl p-6 shadow-2xl shadow-black transform transition-transform duration-300 ease-out ${
          animateIn ? "scale-100 translate-y-0" : "scale-95 translate-y-4"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-white transition-colors p-1 rounded-md hover:bg-zinc-800"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20">
            <AlertTriangle className="w-6 h-6 text-red-500" />
          </div>

          <div className="space-y-2">
            <h3 className="text-lg font-bold text-white">Delete Controller?</h3>
            <p className="text-sm text-zinc-400">
              Are you sure you want to remove the <span className="font-bold text-white">{presetName}</span> controller from this project? This will remove its navigation link.
            </p>
          </div>

          <div className="w-full bg-zinc-950/80 border border-zinc-800 rounded-lg p-4 space-y-3 mt-2 text-left">
            <label className="text-xs font-semibold text-zinc-300 block">
              Type <span className="text-red-400 select-all font-mono">{presetPath}</span> to confirm:
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => {
                setConfirmText(e.target.value);
                setErrorMsg("");
              }}
              placeholder={presetPath}
              className="w-full bg-zinc-900 border border-zinc-700 text-white text-sm rounded-md px-3 py-2 outline-none focus:border-red-500 transition-colors font-mono"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-red-400 bg-red-400/10 py-1.5 px-3 rounded-md w-full text-left font-medium">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center gap-3 w-full pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="flex-1 py-2.5 rounded-md text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting || confirmText.toLowerCase() !== presetPath.toLowerCase()}
              className={`flex-1 py-2.5 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-sm ${
                isDeleting || confirmText.toLowerCase() !== presetPath.toLowerCase()
                  ? "bg-red-900/50 text-red-300/50 cursor-not-allowed"
                  : "bg-red-600 hover:bg-red-700 text-white cursor-pointer shadow-red-900/20"
              }`}
            >
              {isDeleting ? (
                <>
                  <svg className="animate-spin h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Deleting...</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
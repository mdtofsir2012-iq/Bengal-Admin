"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";

interface ProjectNotFoundProps {
  projectId?: string;
  onReturn?: () => void;
}

export default function ProjectNotFound({ projectId = "", onReturn }: ProjectNotFoundProps) {
  const router = useRouter();

  useEffect(() => {
    // Lock body and HTML scroll while Full Screen Project Not Found overlay is visible
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  const handleReturn = () => {
    if (onReturn) {
      onReturn();
    } else {
      router.replace("/dashboard");
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] w-screen h-screen bg-[#0A0A0B] flex flex-col items-center justify-center p-6 text-center select-text overflow-hidden space-y-5">
      {/* Main Image */}
      <img
        src="/images/empty_project.gif"
        alt="Project Not Found"
        className="w-28 h-28 sm:w-32 sm:h-32 object-contain drop-shadow-xl relative z-10 select-none pointer-events-none"
        draggable={false}
      />

      {/* Title & Message */}
      <div className="relative z-10 space-y-2 max-w-md">
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight select-text">
          Project Not Found
        </h2>
        <p className="text-xs sm:text-sm text-zinc-400 font-mono leading-relaxed select-text">
          Project{" "}
          <span className="text-red-400 font-bold select-all cursor-text">
            {projectId || "Unknown Project"}
          </span>{" "}
          has been deleted or does not exist in your database.
        </p>
      </div>

      {/* Action Button */}
      <div className="relative z-10 pt-1">
        <button
          type="button"
          onClick={handleReturn}
          className="px-6 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-sans text-xs font-bold transition-colors shadow-sm cursor-pointer select-none"
        >
          Go to Dashboard
        </button>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import CodeViewer from "@/components/dashboard/code";

interface CopyPasteFirebaseConfigProps {
  value?: string;
  onChange?: (value: string) => void;
  onParsedConfig: (config: {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
    measurementId: string;
    projectName?: string;
  } | null) => void;
}

export function parseFirebaseConfigText(rawText: string) {
  const clean = rawText.trim();
  if (!clean) return null;

  const extractValue = (key: string) => {
    // Matches key: "val", key: 'val', key: `val`, or key: 123456
    const regex = new RegExp(`['"]?${key}['"]?\\s*:\\s*(?:['"\`]([^'"\`]+)['"\`]|([a-zA-Z0-9_.-]+))`, "i");
    const match = clean.match(regex);
    if (match) {
      const val = match[1] || match[2];
      if (val) return val.trim();
    }
    return "";
  };

  const apiKey = extractValue("apiKey");
  const authDomain = extractValue("authDomain");
  const projectId = extractValue("projectId");
  const storageBucket = extractValue("storageBucket");
  const messagingSenderId = extractValue("messagingSenderId");
  const appId = extractValue("appId");
  const measurementId = extractValue("measurementId");

  if (!apiKey && !projectId && !authDomain && !appId) {
    try {
      const jsonMatch = clean.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const jsonCandidate = jsonMatch[0]
          .replace(/([{,]\s*)([a-zA-Z0-9_$]+)\s*:/g, '$1"$2":')
          .replace(/'/g, '"');
        const parsed = JSON.parse(jsonCandidate);
        return {
          apiKey: String(parsed.apiKey || "").trim(),
          authDomain: String(parsed.authDomain || "").trim(),
          projectId: String(parsed.projectId || "").trim(),
          storageBucket: String(parsed.storageBucket || "").trim(),
          messagingSenderId: String(parsed.messagingSenderId || "").trim(),
          appId: String(parsed.appId || "").trim(),
          measurementId: String(parsed.measurementId || "").trim(),
          projectName: String(parsed.projectId || "").trim(),
        };
      }
    } catch {
      // ignore
    }
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    messagingSenderId,
    appId,
    measurementId,
    projectName: projectId ? projectId.replace(/[-_]/g, " ").toUpperCase() : "",
  };
}

export default function CopyPasteFirebaseConfig({
  value,
  onChange,
  onParsedConfig,
}: CopyPasteFirebaseConfigProps) {
  const [internalText, setInternalText] = useState("");
  const pasteText = value !== undefined ? value : internalText;

  const handleTextChange = (val: string) => {
    if (onChange) {
      onChange(val);
    } else {
      setInternalText(val);
    }

    if (val.trim()) {
      const parsed = parseFirebaseConfigText(val);
      if (parsed && (parsed.apiKey || parsed.projectId)) {
        onParsedConfig(parsed);
      } else {
        onParsedConfig(null);
      }
    } else {
      onParsedConfig(null);
    }
  };

  return (
    <div className="space-y-4 w-full pt-2">
      <div className="text-xs text-zinc-400 px-0.5">
        <span>Paste your Firebase Web SDK config snippet below:</span>
      </div>
      <CodeViewer
        value={pasteText}
        onChange={handleTextChange}
        filename="firebaseConfig.js"
        language="Firebase Config"
        rows={10}
        placeholder="// Paste your firebaseConfig snippet here..."
        showCopyButton={true}
      />
    </div>
  );
}

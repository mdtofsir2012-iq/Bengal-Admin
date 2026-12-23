"use client";

import React, { useRef, useState, useEffect, useMemo } from "react";
import { Copy, Check, AlertCircle } from "lucide-react";
import Prism from "prismjs";

export interface CodeError {
  line: number;
  column: number;
  message: string;
  severity: "error" | "warning";
}

export interface CodeViewerProps {
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  filename?: string;
  language?: string;
  rows?: number;
  placeholder?: string;
  showLineNumbers?: boolean;
  showCopyButton?: boolean;
}

// VS Code Dark+ & Android Studio Inspired Vibrant Color Palette
export const PALETTE = {
  background: "#05050A",
  foreground: "#9CDCFE",
  keyword: "#C586C0",
  string: "#CE9178",
  function: "#DCDCAA",
  variable: "#9CDCFE",
  property: "#4FC1FF",
  number: "#B5CEA8",
  comment: "#6A9955",
  operator: "#D4D4D4",
  punctuation: "#808080",
  tagType: "#4EC9B0",
  constant: "#569CD6",
  error: "#F44747",
};

let grammarsLoaded = false;

function loadPrismGrammars() {
  if (grammarsLoaded || typeof window === "undefined") return;
  grammarsLoaded = true;

  try {
    // Load components in strict dependency order
    require("prismjs/components/prism-clike");
    require("prismjs/components/prism-javascript");
    require("prismjs/components/prism-typescript");
    require("prismjs/components/prism-json");
    require("prismjs/components/prism-css");
    require("prismjs/components/prism-python");
    require("prismjs/components/prism-php");
    require("prismjs/components/prism-bash");
    require("prismjs/components/prism-java");
    require("prismjs/components/prism-c");
    require("prismjs/components/prism-cpp");
    require("prismjs/components/prism-csharp");
    require("prismjs/components/prism-sql");
    require("prismjs/components/prism-yaml");
  } catch (e) {
    console.warn("Unable to load extra Prism grammars:", e);
  }
}

/**
 * Calculates line and column from a character index in string
 */
function getLineAndColumnFromIndex(code: string, index: number): { line: number; column: number } {
  const safeIndex = Math.max(0, Math.min(index, code.length));
  let line = 1;
  let column = 1;

  for (let i = 0; i < safeIndex; i++) {
    if (code[i] === "\n") {
      line++;
      column = 1;
    } else {
      column++;
    }
  }

  return { line, column };
}

/**
 * Parses JSON error position from error message or character index
 */
function parseJsonErrorLocation(code: string, errorMsg: string): { line: number; column: number } {
  const posMatch = errorMsg.match(/at position (\d+)/i) || errorMsg.match(/position (\d+)/i);
  if (posMatch) {
    const pos = parseInt(posMatch[1], 10);
    return getLineAndColumnFromIndex(code, pos);
  }

  const lineColMatch = errorMsg.match(/line (\d+)\s*,?\s*column (\d+)/i);
  if (lineColMatch) {
    return {
      line: parseInt(lineColMatch[1], 10),
      column: parseInt(lineColMatch[2], 10),
    };
  }

  if (errorMsg.includes("end of JSON input") || errorMsg.includes("end of input")) {
    const lines = code.split("\n");
    const lastLineIdx = lines.length;
    const lastColIdx = Math.max(1, lines[lines.length - 1].length);
    return { line: lastLineIdx, column: lastColIdx };
  }

  return { line: 1, column: 1 };
}

/**
 * Parses XML/HTML DOMParser error location
 */
function parseXmlErrorLocation(code: string, errorMsg: string): { line: number; column: number } {
  const lineMatch = errorMsg.match(/line\s+(\d+)/i);
  const colMatch = errorMsg.match(/column\s+(\d+)/i);

  const line = lineMatch ? parseInt(lineMatch[1], 10) : 1;
  const column = colMatch ? parseInt(colMatch[1], 10) : 1;

  return { line, column };
}

/**
 * Universal Lexical & Structural Scanner for syntax errors across any language
 */
export function scanGenericSyntaxErrors(code: string): CodeError[] {
  if (!code) return [];
  const errors: CodeError[] = [];
  const lines = code.split("\n");

  interface StackItem {
    char: string;
    line: number;
    col: number;
  }
  const stack: StackItem[] = [];

  let inSingleQuote = false;
  let singleQuoteStart = { line: 1, col: 1 };

  let inDoubleQuote = false;
  let doubleQuoteStart = { line: 1, col: 1 };

  let inBacktick = false;
  let backtickStart = { line: 1, col: 1 };

  let inBlockComment = false;
  let blockCommentStart = { line: 1, col: 1 };

  for (let l = 0; l < lines.length; l++) {
    const currentLine = lines[l];
    const lineNumber = l + 1;
    let inLineComment = false;

    for (let c = 0; c < currentLine.length; c++) {
      const char = currentLine[c];
      const nextChar = currentLine[c + 1] || "";
      const colNumber = c + 1;

      if (inBlockComment) {
        if (char === "*" && nextChar === "/") {
          inBlockComment = false;
          c++;
        }
        continue;
      }

      if (inLineComment) {
        continue;
      }

      const isEscaped = c > 0 && currentLine[c - 1] === "\\" && (c < 2 || currentLine[c - 2] !== "\\");

      if (inSingleQuote) {
        if (char === "'" && !isEscaped) {
          inSingleQuote = false;
        }
        continue;
      }

      if (inDoubleQuote) {
        if (char === '"' && !isEscaped) {
          inDoubleQuote = false;
        }
        continue;
      }

      if (inBacktick) {
        if (char === "`" && !isEscaped) {
          inBacktick = false;
        }
        continue;
      }

      if (char === "/" && nextChar === "*") {
        inBlockComment = true;
        blockCommentStart = { line: lineNumber, col: colNumber };
        c++;
        continue;
      }

      if (char === "/" && nextChar === "/") {
        inLineComment = true;
        c++;
        continue;
      }

      if (char === "#") {
        inLineComment = true;
        continue;
      }

      if (char === "'") {
        inSingleQuote = true;
        singleQuoteStart = { line: lineNumber, col: colNumber };
        continue;
      }

      if (char === '"') {
        inDoubleQuote = true;
        doubleQuoteStart = { line: lineNumber, col: colNumber };
        continue;
      }

      if (char === "`") {
        inBacktick = true;
        backtickStart = { line: lineNumber, col: colNumber };
        continue;
      }

      if (char === "(" || char === "{" || char === "[") {
        stack.push({ char, line: lineNumber, col: colNumber });
      } else if (char === ")" || char === "}" || char === "]") {
        if (stack.length === 0) {
          errors.push({
            line: lineNumber,
            column: colNumber,
            message: `Unmatched closing bracket '${char}'`,
            severity: "error",
          });
          return errors;
        }

        const top = stack.pop()!;
        const expectedPair: Record<string, string> = { "(": ")", "{": "}", "[": "]" };
        if (expectedPair[top.char] !== char) {
          errors.push({
            line: lineNumber,
            column: colNumber,
            message: `Mismatched bracket: expected '${expectedPair[top.char]}' for '${top.char}' from Line ${top.line}:${top.col}, but found '${char}'`,
            severity: "error",
          });
          return errors;
        }
      }
    }

    if (inSingleQuote) {
      errors.push({
        line: singleQuoteStart.line,
        column: singleQuoteStart.col,
        message: "Unclosed single-quoted string literal",
        severity: "error",
      });
      return errors;
    }

    if (inDoubleQuote) {
      errors.push({
        line: doubleQuoteStart.line,
        column: doubleQuoteStart.col,
        message: "Unclosed double-quoted string literal",
        severity: "error",
      });
      return errors;
    }
  }

  if (inBacktick) {
    errors.push({
      line: backtickStart.line,
      column: backtickStart.col,
      message: "Unclosed template string literal (`)",
      severity: "error",
    });
    return errors;
  }

  if (inBlockComment) {
    errors.push({
      line: blockCommentStart.line,
      column: blockCommentStart.col,
      message: "Unclosed block comment (/*)",
      severity: "error",
    });
    return errors;
  }

  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1];
    const expectedPair: Record<string, string> = { "(": ")", "{": "}", "[": "]" };
    errors.push({
      line: unclosed.line,
      column: unclosed.col,
      message: `Unclosed bracket '${unclosed.char}' (expected '${expectedPair[unclosed.char]}')`,
      severity: "error",
    });
    return errors;
  }

  return errors;
}

/**
 * Finds JS SyntaxError line
 */
function findJsSyntaxErrorLine(code: string): { line: number; column: number } {
  // Replace ESM import/export statements preserving newlines so line numbers remain exact
  const sanitizedCode = code
    .replace(/^\s*import\b[\s\S]*?(?:;|\n|$)/gm, (match) => "\n".repeat((match.match(/\n/g) || []).length))
    .replace(/^\s*export\b[\s\S]*?(?:;|\n|$)/gm, (match) => "\n".repeat((match.match(/\n/g) || []).length));

  const lines = sanitizedCode.split("\n");
  for (let i = 1; i <= lines.length; i++) {
    const partialCode = lines.slice(0, i).join("\n");
    try {
      new Function(partialCode);
    } catch (e: any) {
      if (e instanceof SyntaxError) {
        const msg = (e.message || "").toLowerCase();
        if (
          !msg.includes("unexpected end") &&
          !msg.includes("missing )") &&
          !msg.includes("unterminated") &&
          !msg.includes("cannot use import statement") &&
          !msg.includes("unexpected token 'export'")
        ) {
          const currentLineText = lines[i - 1];
          return { line: i, column: Math.max(1, currentLineText.length) };
        }
      }
    }
  }
  return { line: lines.length, column: Math.max(1, lines[lines.length - 1].length) };
}

/**
 * Maps Prism AST Token Types to User's Custom Color Palette
 */
function getTokenColor(tokenType: string): string {
  switch (tokenType) {
    case "comment":
    case "prolog":
    case "doctype":
    case "cdata":
      return PALETTE.comment;

    case "string":
    case "char":
    case "attr-value":
    case "regex":
    case "inserted":
      return PALETTE.string;

    case "number":
    case "boolean":
      return PALETTE.number;

    case "function":
    case "function-variable":
    case "method":
      return PALETTE.function;

    case "keyword":
    case "atrule":
    case "rule":
    case "important":
      return PALETTE.keyword;

    case "class-name":
    case "tag":
    case "type":
    case "namespace":
    case "selector":
      return PALETTE.tagType;

    case "constant":
    case "builtin":
    case "symbol":
      return PALETTE.constant;

    case "property":
    case "attr-name":
      return PALETTE.property;

    case "variable":
    case "parameter":
    case "entity":
      return PALETTE.variable;

    case "operator":
      return PALETTE.operator;

    case "punctuation":
      return PALETTE.punctuation;

    case "error":
    case "deleted":
    case "invalid":
      return PALETTE.error;

    default:
      return PALETTE.foreground;
  }
}

/**
 * Selects Prism Grammar based on Language Name
 */
function getPrismGrammar(languageName: string): Prism.Grammar {
  loadPrismGrammars();

  const norm = (languageName || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (norm.includes("py") && Prism.languages.python) return Prism.languages.python;
  if (norm.includes("php") && Prism.languages.php) return Prism.languages.php;
  if (norm.includes("css") && Prism.languages.css) return Prism.languages.css;
  if (norm.includes("json") && Prism.languages.json) return Prism.languages.json;
  if ((norm.includes("yaml") || norm.includes("yml")) && Prism.languages.yaml) return Prism.languages.yaml;
  if ((norm.includes("bash") || norm.includes("sh")) && Prism.languages.bash) return Prism.languages.bash;
  if (norm.includes("java") && Prism.languages.java) return Prism.languages.java;
  if ((norm.includes("cpp") || norm.includes("c++")) && Prism.languages.cpp) return Prism.languages.cpp;
  if ((norm.includes("cs") || norm.includes("c#")) && Prism.languages.csharp) return Prism.languages.csharp;
  if (norm.includes("sql") && Prism.languages.sql) return Prism.languages.sql;
  if ((norm.includes("ts") || norm.includes("typescript")) && Prism.languages.typescript) return Prism.languages.typescript;

  return Prism.languages.javascript || Prism.languages.clike;
}

/**
 * Scans Prism AST for token-level errors
 */
function findPrismTokenErrors(code: string, language: string): CodeError[] {
  try {
    const grammar = getPrismGrammar(language);
    const tokens = Prism.tokenize(code, grammar);

    const errors: CodeError[] = [];
    let currentCharIndex = 0;

    function walk(tokensList: (string | Prism.Token)[]) {
      for (const token of tokensList) {
        if (typeof token === "string") {
          currentCharIndex += token.length;
        } else {
          const isErr = token.type === "error" || token.type === "invalid" || token.type.includes("error");
          if (isErr) {
            const pos = getLineAndColumnFromIndex(code, currentCharIndex);
            errors.push({
              line: pos.line,
              column: pos.column,
              message: `Invalid token '${String(token.content)}'`,
              severity: "error",
            });
          }

          if (Array.isArray(token.content)) {
            walk(token.content);
          } else if (typeof token.content === "object" && token.content !== null) {
            walk([token.content as any]);
          } else {
            currentCharIndex += String(token.content).length;
          }
        }
      }
    }

    walk(tokens);
    return errors;
  } catch {
    return [];
  }
}

/**
 * Comprehensive Code Error Detector Engine
 */
export function detectCodeErrors(code: string, language: string = ""): CodeError[] {
  if (!code || !code.trim()) return [];

  const normLang = (language || "").toLowerCase().trim();

  // 1. JSON Parsing Check
  if (normLang.includes("json") || (code.trim().startsWith("{") && normLang === "")) {
    try {
      JSON.parse(code);
    } catch (e: any) {
      const msg = e.message || "Invalid JSON syntax";
      const pos = parseJsonErrorLocation(code, msg);
      return [
        {
          line: pos.line,
          column: pos.column,
          message: `JSON Error: ${msg}`,
          severity: "error",
        },
      ];
    }
  }

  // 2. Generic Structural & Syntax Scanner
  const genericErrors = scanGenericSyntaxErrors(code);
  if (genericErrors.length > 0) {
    return genericErrors;
  }

  // 3. JavaScript / TypeScript Syntax Verification
  if (
    normLang.includes("js") ||
    normLang.includes("javascript") ||
    normLang.includes("ts") ||
    normLang.includes("typescript")
  ) {
    try {
      // Replace ESM import/export statements preserving newlines so line numbers remain exact
      const sanitizedCode = code
        .replace(/^\s*import\b[\s\S]*?(?:;|\n|$)/gm, (match) => "\n".repeat((match.match(/\n/g) || []).length))
        .replace(/^\s*export\b[\s\S]*?(?:;|\n|$)/gm, (match) => "\n".repeat((match.match(/\n/g) || []).length));

      new Function(sanitizedCode);
    } catch (e: any) {
      if (e instanceof SyntaxError) {
        const msg = (e.message || "").toLowerCase();
        if (
          !msg.includes("cannot use import statement") &&
          !msg.includes("unexpected token 'export'")
        ) {
          const pos = findJsSyntaxErrorLine(code);
          return [
            {
              line: pos.line,
              column: pos.column,
              message: `SyntaxError: ${e.message}`,
              severity: "error",
            },
          ];
        }
      }
    }
  }

  // 4. HTML/XML DOMParser Check
  if (typeof window !== "undefined" && (normLang.includes("html") || normLang.includes("xml"))) {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(code, normLang.includes("xml") ? "text/xml" : "text/html");
      const errNode = doc.querySelector("parsererror");
      if (errNode) {
        const errText = errNode.textContent || "XML/HTML Syntax Error";
        const pos = parseXmlErrorLocation(code, errText);
        return [
          {
            line: pos.line,
            column: pos.column,
            message: `HTML/XML Error: ${errText.split("\n")[0]}`,
            severity: "error",
          },
        ];
      }
    } catch {
      // Ignore fallback
    }
  }

  // 5. Prism Token Level Error Check
  const prismErrors = findPrismTokenErrors(code, language);
  if (prismErrors.length > 0) {
    return prismErrors;
  }

  return [];
}

/**
 * Smart Contextual Tokenizer for untokenized plain strings in code lines
 * Adds rich VS Code / Android Studio coloring for function calls, properties, variables, keywords, and punctuation.
 */
function highlightPlainString(text: string, keyPrefix: string | number): React.ReactNode[] {
  if (!text) return [];

  // Match keywords, function calls, property accesses, numbers, punctuation, and operators
  const regex = /(\b(?:function|const|let|var|if|else|return|for|while|switch|case|break|continue|new|try|catch|finally|throw|import|export|default|class|extends|async|await|typeof|instanceof|void|delete|in|of|yield|this|super|null|undefined|true|false|match|allow|service|read|write|get|list|create|update|delete)\b)|(\b[a-zA-Z_$][a-zA-Z0-9_$]*\b(?=\s*\())|((?<=\.)\b[a-zA-Z_$][a-zA-Z0-9_$]*\b)|(\b[a-zA-Z_$][a-zA-Z0-9_$]*\b)|(\b\d+(?:\.\d+)?\b)|([{}[\]();,.:])|([^\s\w{}[\]();,.:]+)/g;

  const result: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(text)) !== null) {
    const matchText = match[0];
    const matchStart = match.index;

    if (matchStart > lastIndex) {
      const nonMatched = text.slice(lastIndex, matchStart);
      result.push(
        <span key={`${keyPrefix}-plain-${idx++}`} style={{ color: PALETTE.foreground }}>
          {nonMatched}
        </span>
      );
    }

    let color = PALETTE.foreground;

    if (match[1]) {
      // Keyword
      color = PALETTE.keyword;
    } else if (match[2]) {
      // Function call (e.g. alert(), getElementById(), toggleIfoBox())
      color = PALETTE.function;
    } else if (match[3]) {
      // Property access (e.g. .style, .display, .value)
      color = PALETTE.property;
    } else if (match[4]) {
      // Variable / Identifier (e.g. box, document, window)
      color = PALETTE.variable;
    } else if (match[5]) {
      // Number / Literal
      color = PALETTE.number;
    } else if (match[6]) {
      // Punctuation / Brackets
      color = PALETTE.punctuation;
    } else if (match[7]) {
      // Operators
      color = PALETTE.operator;
    }

    result.push(
      <span key={`${keyPrefix}-m-${idx++}`} style={{ color }}>
        {matchText}
      </span>
    );

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    result.push(
      <span key={`${keyPrefix}-end`} style={{ color: PALETTE.foreground }}>
        {text.slice(lastIndex)}
      </span>
    );
  }

  return result;
}

/**
 * Recursively renders Prism Token AST nodes with Custom Palette Colors
 */
function renderPrismToken(token: string | Prism.Token, key: string | number): React.ReactNode {
  if (typeof token === "string") {
    return highlightPlainString(token, key);
  }

  const isErr = token.type === "error" || token.type === "invalid" || token.type.includes("error");
  const tokenColor = isErr ? PALETTE.error : getTokenColor(token.type);

  if (Array.isArray(token.content)) {
    return (
      <span
        key={key}
        style={{
          color: tokenColor,
          textDecoration: isErr ? "underline wavy #F44747" : undefined,
          textDecorationSkipInk: "none",
        }}
      >
        {token.content.map((child, idx) => renderPrismToken(child, `${key}-${idx}`))}
      </span>
    );
  }

  return (
    <span
      key={key}
      style={{
        color: tokenColor,
        textDecoration: isErr ? "underline wavy #F44747" : undefined,
        textDecorationSkipInk: "none",
      }}
    >
      {String(token.content)}
    </span>
  );
}

/**
 * Language-Aware Line Tokenizer driven by PrismJS Engine
 */
export function highlightCodeLine(line: string, language: string = "javascript"): React.ReactNode[] {
  if (!line) return ["\u00A0"];

  try {
    const grammar = getPrismGrammar(language);
    const tokens = Prism.tokenize(line, grammar);
    return tokens.map((token, idx) => renderPrismToken(token, idx));
  } catch {
    return highlightPlainString(line, "err");
  }
}

export default function CodeViewer({
  value = "",
  onChange,
  readOnly = false,
  filename = "code.js",
  language = "JavaScript",
  rows = 10,
  placeholder = "",
  showLineNumbers = true,
  showCopyButton = true,
}: CodeViewerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const errors = useMemo(() => {
    return detectCodeErrors(value, language);
  }, [value, language]);

  const lines = (value || "").split("\n");
  const displayLinesCount = Math.max(lines.length, rows);
  const minHeight = Math.max(displayLinesCount * 20 + 32, 220);

  const handleScroll = () => {
    if (textareaRef.current) {
      if (preRef.current) {
        preRef.current.scrollTop = textareaRef.current.scrollTop;
        preRef.current.scrollLeft = textareaRef.current.scrollLeft;
      }
      if (lineNumbersRef.current) {
        lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
      }
    }
  };

  const handleCopy = () => {
    if (!value) return;
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const scrollToLine = (lineNumber: number) => {
    const lineTop = Math.max(0, (lineNumber - 1) * 20);
    if (textareaRef.current) {
      textareaRef.current.scrollTop = lineTop;
    }
    if (preRef.current) {
      preRef.current.scrollTop = lineTop;
    }
    if (lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = lineTop;
    }
  };

  return (
    <div
      style={{ backgroundColor: PALETTE.background }}
      className="relative w-full border border-zinc-800 rounded-md overflow-hidden font-mono text-xs leading-5 focus-within:border-blue-500 transition-colors shadow-2xl flex flex-col"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-zinc-950 border-b border-zinc-800 text-xs text-zinc-400 select-none">
        <div className="flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full ${errors.length > 0 ? "bg-red-500 animate-pulse" : "bg-blue-500"}`}
          ></span>
          <span className="text-zinc-300 font-semibold">{filename}</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-zinc-500 font-mono text-[11px]">UTF-8</span>
          <span className="text-zinc-500 font-mono text-[11px]">{language}</span>

          {errors.length > 0 && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-red-950/80 border border-red-800/80 text-red-400 text-[11px] font-medium">
              <AlertCircle className="w-3 h-3 text-red-400" />
              <span>{errors.length} {errors.length === 1 ? "Error" : "Errors"}</span>
            </span>
          )}

          {showCopyButton && Boolean(value && value.trim()) && (
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-[11px] font-sans font-medium transition-colors cursor-pointer border border-zinc-800 ml-1 animate-in fade-in duration-200"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Editor / Viewer Body */}
      <div className="flex relative flex-1" style={{ minHeight: `${minHeight}px` }}>
        {/* Line Numbers Column */}
        {showLineNumbers && (
          <div
            ref={lineNumbersRef}
            className="w-12 py-4 bg-zinc-950/95 border-r border-zinc-800/80 select-none text-zinc-600 text-right pr-2 shrink-0 overflow-hidden"
          >
            {Array.from({ length: displayLinesCount }).map((_, idx) => {
              const lineNum = idx + 1;
              const hasErr = errors.some((e) => e.line === lineNum);
              const lineErr = errors.find((e) => e.line === lineNum);

              return (
                <div
                  key={idx}
                  className={`h-5 leading-5 flex items-center justify-end font-mono text-[11px] ${
                    hasErr ? "text-red-400 font-bold bg-red-950/50 -mr-2 pr-2" : ""
                  }`}
                  title={lineErr ? `Line ${lineErr.line}, Col ${lineErr.column}: ${lineErr.message}` : undefined}
                >
                  {hasErr && <AlertCircle className="w-3 h-3 text-red-500 mr-1 shrink-0" />}
                  <span>{lineNum}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Code View & Textarea Container */}
        <div className="relative flex-1 grid grid-cols-1 grid-rows-1 overflow-hidden">
          {/* Syntax Highlighted Pre (Background Layer) */}
          <pre
            ref={preRef}
            aria-hidden="true"
            style={{ backgroundColor: PALETTE.background, minHeight: `${minHeight}px` }}
            className="col-start-1 row-start-1 p-4 m-0 whitespace-pre overflow-x-auto font-mono text-xs leading-5"
          >
            {mounted
              ? lines.map((line, idx) => {
                  const lineNum = idx + 1;
                  const lineErr = errors.find((e) => e.line === lineNum);

                  if (lineErr) {
                    return (
                      <div
                        key={idx}
                        className="h-5 leading-5 flex items-center bg-red-500/10 border-l-2 border-red-500 -ml-4 pl-3 pr-4"
                        title={`Line ${lineErr.line}, Col ${lineErr.column}: ${lineErr.message}`}
                      >
                        <span className="underline decoration-red-500 decoration-wavy decoration-2 w-full">
                          {highlightCodeLine(line, language)}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div key={idx} className="h-5 leading-5">
                      {highlightCodeLine(line, language)}
                    </div>
                  );
                })
              : lines.map((line, idx) => (
                  <div key={idx} className="h-5 leading-5" style={{ color: PALETTE.foreground }}>
                    {line || "\u00A0"}
                  </div>
                ))}
          </pre>

          {/* Textarea (Foreground Editing Layer) */}
          {!readOnly && (
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => onChange?.(e.target.value)}
              onScroll={handleScroll}
              spellCheck={false}
              rows={rows}
              placeholder={placeholder}
              style={{ minHeight: `${minHeight}px` }}
              className="col-start-1 row-start-1 w-full p-4 m-0 bg-transparent text-transparent caret-white resize-none focus:outline-none whitespace-pre font-mono text-xs leading-5 overflow-hidden"
            />
          )}
        </div>
      </div>

      {/* Live Error Status Banner */}
      {errors.length > 0 && (
        <div
          onClick={() => scrollToLine(errors[0].line)}
          className="flex items-center justify-between px-4 py-2 bg-red-950/90 border-t border-red-900/80 text-xs text-red-200 cursor-pointer hover:bg-red-900/95 transition-colors select-none shrink-0"
          title="Click to jump to error"
        >
          <div className="flex items-center gap-2 overflow-hidden">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 animate-pulse" />
            <span className="font-semibold text-red-300">
              Line {errors[0].line}, Col {errors[0].column}:
            </span>
            <span className="truncate text-red-200 font-mono">{errors[0].message}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0 ml-3">
            <span className="px-2 py-0.5 rounded bg-red-900/80 border border-red-700/60 text-[10px] font-bold text-red-300">
              {errors.length} {errors.length === 1 ? "Error" : "Errors"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

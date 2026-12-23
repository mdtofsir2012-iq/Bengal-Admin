/**
 * Advanced Low Stock Alert Threshold Feature Checker Utility (2011-2026)
 * Detects low stock threshold, alert level, reorder point, and minimum quantity fields in product records.
 */

export const STANDARD_LOW_STOCK_THRESHOLD_FIELDS = [
  "lowStockThreshold",
  "low_stock_threshold",
  "alertThreshold",
  "alert_threshold",
  "minStockThreshold",
  "min_stock_threshold",
  "lowStockLimit",
  "low_stock_limit",
  "minStock",
  "min_stock",
  "reorderPoint",
  "reorder_point",
  "reorderLevel",
  "reorder_level",
  "lowStockAlert",
  "low_stock_alert",
  "threshold",
  "alertLimit",
  "alert_limit",
  "minimumQuantity",
  "minimum_quantity",
  "minQty",
  "min_qty",
  "minimumStock",
  "minimum_stock",
  "safetyStock",
  "safety_stock",
  "bufferStock",
  "buffer_stock",
];

export interface LowStockThresholdCheckResult {
  hasThresholdField: boolean;
  detectedField: string | null;
  message: string;
}

export function checkProductLowStockThresholdCapability(product: Record<string, any>): LowStockThresholdCheckResult {
  if (!product || typeof product !== "object") {
    return {
      hasThresholdField: false,
      detectedField: null,
      message: "Product record is empty or invalid. Low stock threshold feature unavailable.",
    };
  }

  const keys = Object.keys(product);

  // 1. Exact or case-insensitive match against STANDARD_LOW_STOCK_THRESHOLD_FIELDS
  const foundKey = keys.find(
    (k) =>
      STANDARD_LOW_STOCK_THRESHOLD_FIELDS.includes(k) ||
      STANDARD_LOW_STOCK_THRESHOLD_FIELDS.some((f) => k.toLowerCase() === f.toLowerCase())
  );

  if (foundKey) {
    return {
      hasThresholdField: true,
      detectedField: foundKey,
      message: `Low stock threshold field '${foundKey}' detected.`,
    };
  }

  // 2. Fuzzy match for keys containing 'threshold', 'alert', 'reorder', 'min', or 'limit'
  const fuzzyKey = keys.find((k) => {
    const lower = k.toLowerCase();
    return (
      lower.includes("threshold") ||
      lower.includes("alert") ||
      lower.includes("reorder") ||
      (lower.includes("min") && (lower.includes("stock") || lower.includes("qty") || lower.includes("limit"))) ||
      lower.includes("limit")
    );
  });

  if (fuzzyKey) {
    return {
      hasThresholdField: true,
      detectedField: fuzzyKey,
      message: `Low stock threshold field '${fuzzyKey}' detected via fuzzy analysis.`,
    };
  }

  return {
    hasThresholdField: false,
    detectedField: null,
    message: "No low stock threshold field found in product document. Please add a threshold field (e.g. 'lowStockThreshold' or 'alertThreshold') to your database.",
  };
}

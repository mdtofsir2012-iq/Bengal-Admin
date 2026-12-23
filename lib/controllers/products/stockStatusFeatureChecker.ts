/**
 * Advanced Stock Status Feature Checker Utility (2011-2026)
 * Detects stock status, availability, and active state fields in product records.
 */

export const STANDARD_STOCK_STATUS_FIELDS = [
  "stockStatus",
  "stock_status",
  "stockState",
  "stock_state",
  "inStock",
  "in_stock",
  "stockIn",
  "stock_in",
  "isStockIn",
  "is_stock_in",
  "availability",
  "isAvailable",
  "is_available",
  "available",
  "outOfStock",
  "out_of_stock",
  "isOutOfStock",
  "is_out_of_stock",
  "inventoryStatus",
  "inventory_status",
  "productStatus",
  "product_status",
  "itemStatus",
  "item_status",
  "goodsStatus",
  "goods_status",
  "status",
  "state",
  "active",
  "isActive",
  "is_active",
  "availableForSale",
  "available_for_sale",
  "isBackorder",
  "is_backorder",
  "backorder",
  "readyToShip",
  "ready_to_ship",
  "isReadyToShip",
  "is_ready_to_ship",
  "isSellable",
  "is_sellable",
  "sellable",
];

export interface StockStatusCheckResult {
  hasStockField: boolean;
  detectedField: string | null;
  message: string;
}

export function checkProductStockStatusCapability(product: Record<string, any>): StockStatusCheckResult {
  if (!product || typeof product !== "object") {
    return {
      hasStockField: false,
      detectedField: null,
      message: "Product record is empty or invalid. Stock status feature unavailable.",
    };
  }

  const keys = Object.keys(product);

  // 1. Exact or case-insensitive match against STANDARD_STOCK_STATUS_FIELDS
  const foundKey = keys.find(
    (k) =>
      STANDARD_STOCK_STATUS_FIELDS.includes(k) ||
      STANDARD_STOCK_STATUS_FIELDS.some((f) => k.toLowerCase() === f.toLowerCase())
  );

  if (foundKey) {
    return {
      hasStockField: true,
      detectedField: foundKey,
      message: `Stock status field '${foundKey}' detected.`,
    };
  }

  // 2. Fuzzy match for keys containing 'stock' or 'status' or 'avail'
  const fuzzyKey = keys.find((k) => {
    const lower = k.toLowerCase();
    return (
      (lower.includes("stock") && (lower.includes("status") || lower.includes("state") || lower.includes("in") || lower.includes("out"))) ||
      lower.includes("avail") ||
      lower.includes("inventory_status") ||
      lower.includes("product_status") ||
      lower.includes("item_status")
    );
  });

  if (fuzzyKey) {
    return {
      hasStockField: true,
      detectedField: fuzzyKey,
      message: `Stock status field '${fuzzyKey}' detected via fuzzy analysis.`,
    };
  }

  return {
    hasStockField: false,
    detectedField: null,
    message: "No stock status field found in product document. Please add a stock status field (e.g. 'stockStatus' or 'inStock') to your database.",
  };
}

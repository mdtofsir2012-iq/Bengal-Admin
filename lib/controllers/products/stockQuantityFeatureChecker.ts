/**
 * Advanced Stock Quantity Feature Checker Utility (2011-2026)
 * Detects stock quantity, inventory count, units, and stock amount fields in product records.
 */

export const STANDARD_STOCK_QTY_FIELDS = [
  "stockQuantity",
  "stock_quantity",
  "quantity",
  "qty",
  "stockCount",
  "stock_count",
  "availableQuantity",
  "available_quantity",
  "inventory",
  "inventoryCount",
  "inventory_count",
  "units",
  "stock",
  "stockAmount",
  "stock_amount",
  "totalStock",
  "total_stock",
  "itemCount",
  "item_count",
  "remainingStock",
  "remaining_stock",
  "remainingQuantity",
  "remaining_quantity",
  "productCount",
  "product_count",
  "warehouseStock",
  "warehouse_stock",
  "storeStock",
  "store_stock",
  "onHand",
  "on_hand",
  "quantityOnHand",
  "quantity_on_hand",
  "count",
  "amount",
  "available_qty",
  "availableQty",
];

export interface StockQtyCheckResult {
  hasQtyField: boolean;
  detectedField: string | null;
  message: string;
}

export function checkProductStockQtyCapability(product: Record<string, any>): StockQtyCheckResult {
  if (!product || typeof product !== "object") {
    return {
      hasQtyField: false,
      detectedField: null,
      message: "Product record is empty or invalid. Stock quantity feature unavailable.",
    };
  }

  const keys = Object.keys(product);

  // 1. Exact or case-insensitive match against STANDARD_STOCK_QTY_FIELDS
  const foundKey = keys.find(
    (k) =>
      STANDARD_STOCK_QTY_FIELDS.includes(k) ||
      STANDARD_STOCK_QTY_FIELDS.some((f) => k.toLowerCase() === f.toLowerCase())
  );

  if (foundKey) {
    return {
      hasQtyField: true,
      detectedField: foundKey,
      message: `Stock quantity field '${foundKey}' detected.`,
    };
  }

  // 2. Fuzzy match for keys containing 'quantity', 'qty', 'count', or 'inventory'
  const fuzzyKey = keys.find((k) => {
    const lower = k.toLowerCase();
    return (
      lower.includes("qty") ||
      lower.includes("quantity") ||
      lower.includes("count") ||
      lower.includes("inventory") ||
      (lower.includes("stock") && (lower.includes("num") || lower.includes("val") || lower.includes("level")))
    );
  });

  if (fuzzyKey) {
    return {
      hasQtyField: true,
      detectedField: fuzzyKey,
      message: `Stock quantity field '${fuzzyKey}' detected via fuzzy analysis.`,
    };
  }

  return {
    hasQtyField: false,
    detectedField: null,
    message: "No stock quantity field found in product document. Please add a quantity field (e.g. 'stockQuantity' or 'quantity') to your database.",
  };
}

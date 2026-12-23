/**
 * Advanced Product Price Checker Utility (2011-2026)
 * Checks product database records against standard price, cost, amount, rate, and pricing field names.
 */

export const STANDARD_PRICE_FIELDS = [
  "price",
  "cost",
  "amount",
  "rate",
  "regularPrice",
  "regular_price",
  "salePrice",
  "sale_price",
  "unitPrice",
  "unit_price",
  "discountPrice",
  "discount_price",
  "wholesalePrice",
  "wholesale_price",
  "retailPrice",
  "retail_price",
  "listPrice",
  "list_price",
  "msrp",
  "suggestedPrice",
  "suggested_price",
  "purchasePrice",
  "purchase_price",
  "sellingPrice",
  "selling_price",
  "netPrice",
  "net_price",
  "grossPrice",
  "gross_price",
  "basePrice",
  "base_price",
  "customPrice",
  "custom_price",
  "specialPrice",
  "special_price",
  "promotionalPrice",
  "promotional_price",
  "tierPrice",
  "tier_price",
  "memberPrice",
  "member_price",
  "dealerPrice",
  "dealer_price",
  "costPrice",
  "cost_price",
  "itemPrice",
  "item_price",
  "productPrice",
  "product_price",
  "mrp",
  "value",
  "charge",
  "fee",
];

export interface PriceCheckResult {
  hasPriceField: boolean;
  detectedFields: string[];
  message: string;
}

export function checkProductPriceCapability(product: Record<string, any>): PriceCheckResult {
  if (!product || typeof product !== "object") {
    return {
      hasPriceField: false,
      detectedFields: [],
      message: "Product record is empty or invalid. Price feature unavailable.",
    };
  }

  const keys = Object.keys(product);

  // 1. Exact or case-insensitive match against STANDARD_PRICE_FIELDS
  const foundKeys = keys.filter(
    (k) =>
      k !== "id" &&
      (STANDARD_PRICE_FIELDS.includes(k) ||
        STANDARD_PRICE_FIELDS.some((f) => k.toLowerCase() === f.toLowerCase()) ||
        /price|cost|amount|rate|msrp|mrp|charge|fee/i.test(k))
  );

  // Remove duplicates
  const uniqueKeys = Array.from(new Set(foundKeys));

  if (uniqueKeys.length === 0) {
    return {
      hasPriceField: false,
      detectedFields: [],
      message: "No price field found in product document. Please add a price field (e.g. 'price' or 'cost') to your database.",
    };
  }

  return {
    hasPriceField: true,
    detectedFields: uniqueKeys,
    message: `Price fields found: ${uniqueKeys.join(", ")}.`,
  };
}

/**
 * Advanced Order Status Feature Checker Utility
 * Detects order status, fulfillment status, payment state, and order lifecycle fields in order records.
 */

export const STANDARD_ORDER_STATUS_FIELDS = [
  "orderStatus",
  "order_status",
  "status",
  "state",
  "orderState",
  "order_state",
  "fulfillmentStatus",
  "fulfillment_status",
  "fulfillmentState",
  "fulfillment_state",
  "paymentStatus",
  "payment_status",
  "deliveryStatus",
  "delivery_status",
  "stage",
  "orderStage",
  "order_stage",
  "processStatus",
  "process_status",
  "shipmentStatus",
  "shipment_status",
  "currentStatus",
  "current_status",
  "orderProgress",
  "order_progress",
];

export const COMMON_ORDER_STATUSES = [
  { label: "Pending", value: "Pending", color: "amber" },
  { label: "Processing", value: "Processing", color: "blue" },
  { label: "Packed", value: "Packed", color: "purple" },
  { label: "Shipped", value: "Shipped", color: "indigo" },
  { label: "In Transit", value: "In Transit", color: "cyan" },
  { label: "Out for Delivery", value: "Out for Delivery", color: "sky" },
  { label: "Delivered", value: "Delivered", color: "emerald" },
  { label: "Paid", value: "Paid", color: "green" },
  { label: "On Hold", value: "On Hold", color: "yellow" },
  { label: "Cancelled", value: "Cancelled", color: "red" },
  { label: "Refunded", value: "Refunded", color: "rose" },
  { label: "Returned", value: "Returned", color: "orange" },
];

export interface OrderStatusCheckResult {
  hasStatusField: boolean;
  detectedField: string | null;
  message: string;
}

export function checkOrderStatusCapability(order: Record<string, any>): OrderStatusCheckResult {
  if (!order || typeof order !== "object") {
    return {
      hasStatusField: false,
      detectedField: null,
      message: "Order record is empty. Order status feature unavailable.",
    };
  }

  const keys = Object.keys(order);

  // 1. Exact or case-insensitive match against STANDARD_ORDER_STATUS_FIELDS
  const foundKey = keys.find(
    (k) =>
      STANDARD_ORDER_STATUS_FIELDS.includes(k) ||
      STANDARD_ORDER_STATUS_FIELDS.some((f) => k.toLowerCase() === f.toLowerCase())
  );

  if (foundKey) {
    return {
      hasStatusField: true,
      detectedField: foundKey,
      message: `Order status field '${foundKey}' detected.`,
    };
  }

  // 2. Fuzzy match for keys containing 'status' or 'state' or 'stage'
  const fuzzyKey = keys.find((k) => {
    const lower = k.toLowerCase();
    return lower.includes("status") || lower.includes("state") || lower.includes("stage") || lower.includes("fulfillment");
  });

  if (fuzzyKey) {
    return {
      hasStatusField: true,
      detectedField: fuzzyKey,
      message: `Order status field '${fuzzyKey}' detected via fuzzy analysis.`,
    };
  }

  return {
    hasStatusField: false,
    detectedField: null,
    message: "No order status field found in order document. Please add an order status field (e.g. 'orderStatus' or 'status') to your database.",
  };
}

/**
 * Dedicated Banner Link Category & Click Action Execution Detector
 * Classifies banner click behavior, button target actions, and provides runtime execution handlers.
 *
 * NOTE: Database field names (e.g. linkUrl, target_url) belong to bannerLinkDetector.
 * This file defines action execution logic and click behavior categories without any slash (/) notation.
 */

export interface BannerLinkCategory {
  id: string;
  name: string;
  description: string;
  actionType: "navigate" | "download" | "modal" | "drawer" | "clipboard" | "share" | "media" | "communication" | "custom" | "none";
  targetAttribute: "_self" | "_blank" | "download" | "action" | "custom";
  executionInstruction: string;
  badgeColor?: string;
}

export interface BannerLinkTriggerType {
  id: "entire_banner" | "button_only";
  name: string;
  description: string;
}

/**
 * Defines whether clicking the entire banner card or only the CTA button triggers the link action.
 */
export const BANNER_LINK_TRIGGER_TYPES: BannerLinkTriggerType[] = [
  {
    id: "entire_banner",
    name: "Entire Banner Click",
    description: "Clicking anywhere on the banner card triggers the link action",
  },
  {
    id: "button_only",
    name: "CTA Button Only",
    description: "Displays a CTA button; clicking only the button triggers the link action",
  },
];

/**
 * Complete list of 28 banner click actions and target execution categories.
 */
export const BANNER_LINK_CATEGORIES: BannerLinkCategory[] = [
  {
    id: "open_same_tab",
    name: "Open in Same Tab",
    description: "Navigates current browser tab directly to destination URL",
    actionType: "navigate",
    targetAttribute: "_self",
    executionInstruction: "Executes window.location.href = targetUrl within the current browser window",
    badgeColor: "emerald",
  },
  {
    id: "open_new_tab",
    name: "Open in New Tab",
    description: "Opens target URL in a new browser tab or external window",
    actionType: "navigate",
    targetAttribute: "_blank",
    executionInstruction: "Executes window.open(targetUrl, '_blank', 'noopener,noreferrer')",
    badgeColor: "blue",
  },
  {
    id: "direct_download",
    name: "Direct File Download",
    description: "Triggers immediate file download directly to user device",
    actionType: "download",
    targetAttribute: "download",
    executionInstruction: "Creates an invisible anchor element with download attribute and triggers synthetic click",
    badgeColor: "purple",
  },
  {
    id: "open_modal_popup",
    name: "Open Modal Popup",
    description: "Opens an interactive popup modal or lightbox dialog on screen",
    actionType: "modal",
    targetAttribute: "action",
    executionInstruction: "Dispatches open modal event to display targeted popup component overlay",
    badgeColor: "amber",
  },
  {
    id: "open_side_drawer",
    name: "Open Side Drawer",
    description: "Slides open a side navigation panel or drawer sheet",
    actionType: "drawer",
    targetAttribute: "action",
    executionInstruction: "Triggers side panel state change to slide open specified drawer content",
    badgeColor: "indigo",
  },
  {
    id: "in_app_webview",
    name: "In App Web View",
    description: "Opens web page inside embedded in app browser or custom tab",
    actionType: "navigate",
    targetAttribute: "_self",
    executionInstruction: "Invokes native in app webview controller or Chrome Custom Tabs",
    badgeColor: "cyan",
  },
  {
    id: "launch_external_app",
    name: "Launch External App",
    description: "Launches third party mobile app using custom app scheme",
    actionType: "custom",
    targetAttribute: "custom",
    executionInstruction: "Redirects to deep link URI scheme (e.g. app:// or intent://)",
    badgeColor: "violet",
  },
  {
    id: "copy_to_clipboard",
    name: "Copy to Clipboard",
    description: "Copies link URL or promo code text directly to user clipboard",
    actionType: "clipboard",
    targetAttribute: "action",
    executionInstruction: "Executes navigator.clipboard.writeText(url) and displays confirmation notice",
    badgeColor: "teal",
  },
  {
    id: "native_share",
    name: "Native Content Share",
    description: "Opens native system share dialog to share content with friends",
    actionType: "share",
    targetAttribute: "action",
    executionInstruction: "Invokes navigator.share({ title, url }) to open OS native share sheet",
    badgeColor: "pink",
  },
  {
    id: "scroll_to_section",
    name: "Scroll to Page Section",
    description: "Smoothly scrolls current web page down to target element anchor",
    actionType: "navigate",
    targetAttribute: "_self",
    executionInstruction: "Locates DOM element by ID and calls scrollIntoView({ behavior: 'smooth' })",
    badgeColor: "sky",
  },
  {
    id: "play_video_media",
    name: "Play Embedded Video",
    description: "Opens or plays video player stream directly on banner click",
    actionType: "media",
    targetAttribute: "action",
    executionInstruction: "Launches video modal player or auto plays video stream element",
    badgeColor: "rose",
  },
  {
    id: "play_audio_media",
    name: "Play Embedded Audio",
    description: "Starts audio playback or sound clip directly",
    actionType: "media",
    targetAttribute: "action",
    executionInstruction: "Initializes HTML5 Audio instance and triggers audio.play()",
    badgeColor: "orange",
  },
  {
    id: "fullscreen_preview",
    name: "Fullscreen Image Preview",
    description: "Expands image to full screen high resolution preview",
    actionType: "media",
    targetAttribute: "action",
    executionInstruction: "Opens image lightbox overlay with zoom and download capabilities",
    badgeColor: "fuchsia",
  },
  {
    id: "open_live_chat",
    name: "Open Live Support Chat",
    description: "Launches customer support live chat conversation widget",
    actionType: "communication",
    targetAttribute: "action",
    executionInstruction: "Triggers customer support chat widget API (e.g. Crisp, Intercom, Tawk)",
    badgeColor: "emerald",
  },
  {
    id: "click_to_call",
    name: "Direct Phone Call",
    description: "Initiates telephone call dialer prompt on user device",
    actionType: "communication",
    targetAttribute: "_self",
    executionInstruction: "Executes window.location.href = 'tel:' + phoneNumber to launch dialer",
    badgeColor: "rose",
  },
  {
    id: "click_to_sms",
    name: "Direct SMS Message",
    description: "Opens default messaging app with prefilled text message",
    actionType: "communication",
    targetAttribute: "_self",
    executionInstruction: "Executes window.location.href = 'sms:' + number to open messaging app",
    badgeColor: "indigo",
  },
  {
    id: "click_to_email",
    name: "Direct Email Composer",
    description: "Opens default email application with prefilled recipient details",
    actionType: "communication",
    targetAttribute: "_self",
    executionInstruction: "Executes window.location.href = 'mailto:' + emailAddress",
    badgeColor: "blue",
  },
  {
    id: "click_to_whatsapp",
    name: "Direct WhatsApp Chat",
    description: "Opens direct WhatsApp chat conversation with prefilled message",
    actionType: "communication",
    targetAttribute: "_blank",
    executionInstruction: "Navigates to https://wa.me/phone Number in a new window",
    badgeColor: "emerald",
  },
  {
    id: "expand_accordion",
    name: "Expand Banner Content",
    description: "Toggles inline accordion expansion to reveal more banner details",
    actionType: "custom",
    targetAttribute: "action",
    executionInstruction: "Toggles expanded boolean state on banner container card",
    badgeColor: "amber",
  },
  {
    id: "dismiss_banner",
    name: "Close or Dismiss Banner",
    description: "Closes or hides banner banner card from current view",
    actionType: "custom",
    targetAttribute: "action",
    executionInstruction: "Hides banner element from DOM and optionally sets dismissal cookie",
    badgeColor: "zinc",
  },
  {
    id: "trigger_custom_event",
    name: "Trigger Custom Event",
    description: "Executes custom JavaScript callback or analytics tracking code",
    actionType: "custom",
    targetAttribute: "action",
    executionInstruction: "Dispatches custom window CustomEvent or executes callback function",
    badgeColor: "purple",
  },
  {
    id: "show_toast_notice",
    name: "Show Toast Notification",
    description: "Triggers quick alert toast notification on user screen",
    actionType: "custom",
    targetAttribute: "action",
    executionInstruction: "Triggers toast notification manager with message payload",
    badgeColor: "teal",
  },
  {
    id: "focus_form_field",
    name: "Focus Form Input",
    description: "Scrolls page and focuses input cursor on target form field",
    actionType: "navigate",
    targetAttribute: "_self",
    executionInstruction: "Finds target input element by ID or selector and calls input.focus()",
    badgeColor: "cyan",
  },
  {
    id: "reload_current_page",
    name: "Reload Current Page",
    description: "Refreshes or reloads active web page content",
    actionType: "custom",
    targetAttribute: "action",
    executionInstruction: "Executes window.location.reload() to refresh the page",
    badgeColor: "slate",
  },
  {
    id: "delayed_redirect",
    name: "Timed Delayed Redirect",
    description: "Redirects user to destination link after a countdown timer",
    actionType: "navigate",
    targetAttribute: "_self",
    executionInstruction: "Starts countdown timer before setting window.location.href to target URL",
    badgeColor: "orange",
  },
  {
    id: "print_document",
    name: "Print Page or Document",
    description: "Opens browser print dialog to print or save document",
    actionType: "custom",
    targetAttribute: "action",
    executionInstruction: "Executes window.print() to open browser printing interface",
    badgeColor: "stone",
  },
  {
    id: "no_action_display",
    name: "No Action Static Display",
    description: "Static banner graphic with no click action or link redirection",
    actionType: "none",
    targetAttribute: "_self",
    executionInstruction: "No click action executed; click event is prevented or ignored",
    badgeColor: "zinc",
  },
  {
    id: "custom_action",
    name: "Custom User Action",
    description: "Custom unclassified banner interaction behavior",
    actionType: "custom",
    targetAttribute: "custom",
    executionInstruction: "Passes payload to custom banner event listener",
    badgeColor: "zinc",
  },
];

export interface BannerLinkCategoryResult {
  categoryId: string;
  categoryName: string;
  category: BannerLinkCategory;
  url: string | null;
  isValidUrl: boolean;
  message: string;
  actionType: string;
  targetAttribute: string;
  executionInstruction: string;
}

/**
 * Helper function to retrieve category object by ID.
 */
export function getBannerLinkCategoryById(categoryId: string): BannerLinkCategory | undefined {
  if (!categoryId) return undefined;
  return BANNER_LINK_CATEGORIES.find((c) => c.id.toLowerCase() === categoryId.toLowerCase());
}

/**
 * Returns complete list of all banner click action categories.
 */
export function getAllBannerLinkCategories(): BannerLinkCategory[] {
  return BANNER_LINK_CATEGORIES;
}

/**
 * Analyzes banner link URL or action string to detect the most accurate click action category.
 */
export function detectBannerLinkCategory(urlStr: string | null | undefined): BannerLinkCategoryResult {
  if (!urlStr || typeof urlStr !== "string" || !urlStr.trim()) {
    const defaultCat = getBannerLinkCategoryById("no_action_display")!;
    return {
      categoryId: defaultCat.id,
      categoryName: defaultCat.name,
      category: defaultCat,
      url: null,
      isValidUrl: false,
      message: "No link URL provided. Set to static display.",
      actionType: defaultCat.actionType,
      targetAttribute: defaultCat.targetAttribute,
      executionInstruction: defaultCat.executionInstruction,
    };
  }

  const cleanUrl = urlStr.trim();
  const lowerUrl = cleanUrl.toLowerCase();

  // Helper to construct return object
  const createResult = (catId: string, msg: string, isValid = true): BannerLinkCategoryResult => {
    const cat = getBannerLinkCategoryById(catId) || getBannerLinkCategoryById("custom_action")!;
    return {
      categoryId: cat.id,
      categoryName: cat.name,
      category: cat,
      url: cleanUrl,
      isValidUrl: isValid,
      message: msg,
      actionType: cat.actionType,
      targetAttribute: cat.targetAttribute,
      executionInstruction: cat.executionInstruction,
    };
  };

  // 1. Direct Email
  if (lowerUrl.startsWith("mailto:")) {
    return createResult("click_to_email", `Initiates Email Client (${cleanUrl})`);
  }

  // 2. Direct Phone Call
  if (lowerUrl.startsWith("tel:")) {
    return createResult("click_to_call", `Initiates Phone Call (${cleanUrl})`);
  }

  // 3. Direct SMS
  if (lowerUrl.startsWith("sms:")) {
    return createResult("click_to_sms", `Initiates SMS Message (${cleanUrl})`);
  }

  // 4. Direct WhatsApp Chat
  if (lowerUrl.includes("wa.me") || lowerUrl.includes("api.whatsapp.com") || lowerUrl.startsWith("whatsapp:")) {
    return createResult("click_to_whatsapp", `Initiates WhatsApp Chat (${cleanUrl})`);
  }

  // 5. Direct File Download (check file extensions or download query parameter)
  if (
    /\.(pdf|zip|rar|tar|gz|apk|exe|dmg|csv|xlsx?|docx?|pptx?|iso|7z)($|\?)/i.test(cleanUrl) ||
    /[?&]download=true|[?&]export=download/i.test(cleanUrl)
  ) {
    return createResult("direct_download", `Triggers Direct File Download (${cleanUrl})`);
  }

  // 6. Embedded Video Stream
  if (
    /youtube\.com|youtu\.be|vimeo\.com|dailymotion\.com|\.(mp4|webm|m3u8|mov|avi)($|\?)/i.test(cleanUrl)
  ) {
    return createResult("play_video_media", `Plays Embedded Video Media (${cleanUrl})`);
  }

  // 7. Embedded Audio Stream
  if (/\.(mp3|wav|ogg|aac|flac|m4a)($|\?)/i.test(cleanUrl)) {
    return createResult("play_audio_media", `Plays Embedded Audio Media (${cleanUrl})`);
  }

  // 8. Scroll to Page Section Anchor (#section)
  if (cleanUrl.startsWith("#")) {
    return createResult("scroll_to_section", `Scrolls to Anchor Section (${cleanUrl})`);
  }

  // 9. JavaScript or Custom Event Trigger
  if (lowerUrl.startsWith("javascript:") || lowerUrl.startsWith("event:")) {
    return createResult("trigger_custom_event", `Executes Custom Event Script (${cleanUrl})`);
  }

  // 10. External Mobile App Scheme
  if (
    /^[a-zA-Z0-9_.-]+:\/\//.test(cleanUrl) &&
    !lowerUrl.startsWith("http://") &&
    !lowerUrl.startsWith("https://")
  ) {
    return createResult("launch_external_app", `Launches External Mobile App (${cleanUrl})`);
  }

  // 11. External Web Link (Open in New Tab)
  if (lowerUrl.startsWith("http://") || lowerUrl.startsWith("https://")) {
    return createResult("open_new_tab", `Opens External Link in New Tab (${cleanUrl})`);
  }

  // 12. Internal Link (Open in Same Tab)
  return createResult("open_same_tab", `Opens Internal Path in Same Tab (${cleanUrl})`);
}

/**
 * Runtime execution function that handles banner clicks in the browser.
 * Executes exact action behavior based on selected category or link type.
 */
export async function executeBannerLinkAction(
  url: string,
  categoryId?: string
): Promise<{ success: boolean; message: string; actionTaken: string }> {
  if (typeof window === "undefined") {
    return { success: false, message: "Window environment not available", actionTaken: "none" };
  }

  const detected = detectBannerLinkCategory(url);
  const effectiveCatId = categoryId || detected.categoryId;
  const category = getBannerLinkCategoryById(effectiveCatId) || detected.category;

  const targetUrl = (url || "").trim();

  try {
    switch (category.id) {
      case "open_same_tab":
        window.location.href = targetUrl;
        return { success: true, message: `Navigated to ${targetUrl} in same tab`, actionTaken: "same_tab_navigation" };

      case "open_new_tab":
        window.open(targetUrl, "_blank", "noopener,noreferrer");
        return { success: true, message: `Opened ${targetUrl} in new tab`, actionTaken: "new_tab_navigation" };

      case "direct_download": {
        const link = document.createElement("a");
        link.href = targetUrl;
        link.download = targetUrl.split("/").pop() || "download";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return { success: true, message: `Triggered file download for ${targetUrl}`, actionTaken: "file_download" };
      }

      case "copy_to_clipboard":
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(targetUrl);
          return { success: true, message: `Copied '${targetUrl}' to clipboard`, actionTaken: "clipboard_copied" };
        }
        return { success: false, message: "Clipboard API unavailable", actionTaken: "failed" };

      case "native_share":
        if (navigator?.share) {
          await navigator.share({ title: "Banner Link", url: targetUrl });
          return { success: true, message: `Opened native share sheet for ${targetUrl}`, actionTaken: "native_share" };
        }
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(targetUrl)}`, "_blank");
        return { success: true, message: `Fallback share to WhatsApp`, actionTaken: "fallback_share" };

      case "click_to_call":
        window.location.href = targetUrl.startsWith("tel:") ? targetUrl : `tel:${targetUrl}`;
        return { success: true, message: `Dialed phone number ${targetUrl}`, actionTaken: "dialer_opened" };

      case "click_to_sms":
        window.location.href = targetUrl.startsWith("sms:") ? targetUrl : `sms:${targetUrl}`;
        return { success: true, message: `Opened SMS application with ${targetUrl}`, actionTaken: "sms_opened" };

      case "click_to_email":
        window.location.href = targetUrl.startsWith("mailto:") ? targetUrl : `mailto:${targetUrl}`;
        return { success: true, message: `Opened email client with ${targetUrl}`, actionTaken: "email_opened" };

      case "click_to_whatsapp": {
        const waUrl = targetUrl.includes("wa.me") || targetUrl.includes("whatsapp.com")
          ? targetUrl
          : `https://wa.me/${targetUrl.replace(/[^0-9]/g, "")}`;
        window.open(waUrl, "_blank", "noopener,noreferrer");
        return { success: true, message: `Opened WhatsApp chat ${waUrl}`, actionTaken: "whatsapp_opened" };
      }

      case "scroll_to_section": {
        const elementId = targetUrl.replace("#", "");
        const elem = document.getElementById(elementId);
        if (elem) {
          elem.scrollIntoView({ behavior: "smooth" });
          return { success: true, message: `Scrolled smoothly to #${elementId}`, actionTaken: "smooth_scroll" };
        }
        return { success: false, message: `Element #${elementId} not found`, actionTaken: "scroll_failed" };
      }

      case "reload_current_page":
        window.location.reload();
        return { success: true, message: "Reloaded current page", actionTaken: "page_reloaded" };

      case "print_document":
        window.print();
        return { success: true, message: "Opened browser print dialog", actionTaken: "print_dialog" };

      default:
        if (targetUrl.startsWith("http://") || targetUrl.startsWith("https://")) {
          window.open(targetUrl, "_blank", "noopener,noreferrer");
          return { success: true, message: `Opened ${targetUrl} in new window`, actionTaken: "fallback_open" };
        }
        return { success: true, message: `Action '${category.name}' registered for ${targetUrl}`, actionTaken: category.id };
    }
  } catch (err: any) {
    return { success: false, message: `Action execution failed: ${err?.message || err}`, actionTaken: "error" };
  }
}

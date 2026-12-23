"use client";

import React, { useEffect, useState, useRef } from "react";
import {
  X,
  ExternalLink,
  Image as ImageIcon,
  Clock,
  Pencil,
  RotateCcw,
  ChevronDown,
  Save,
  Check,
  Eye,
  EyeOff,
  Sliders,
  Palette,
  Type,
  Smile,
  MousePointerClick,
  Trash2,
  LayoutGrid,
  Link as LinkIcon,
  Compass,
  Volume2,
  VolumeX,
  Maximize2,
  Smartphone,
  Monitor,
  Split,
} from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, setDoc } from "firebase/firestore";
import IconBrowserModal from "@/components/dashboard/projects/IconBrowserModal";
import {
  BannerDataRow,
  resolveBannerPathReference,
  formatFirestoreError,
  findHeaderBannerImage,
  detectImageUrl,
  detectBannerDescription,
  detectBannerName,
  detectBannerLink,
  isVideoUrl,
  detectBannerAutoDelete,
  parseAutoDeleteExpiry,
  formatRemainingTime,
  BANNER_LINK_TRIGGER_TYPES,
  BANNER_LINK_CATEGORIES,
  executeBannerLinkAction,
} from "@/lib/controllers/banners";

interface PreviewBannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  banner: BannerDataRow | null;
  onViewPhoto?: (url: string, banner?: any) => void;
  onEdit?: (banner: BannerDataRow) => void;
  bannerPath?: string;
  userDb?: any;
  onUpdated?: (updatedBanner: BannerDataRow) => void;
}

type HudObjectKey = "title" | "description" | "timer" | "button";

interface ObjectTransform {
  x: number;
  y: number;
  z: number;
  scale: number;
  bgColor: string;
  bgOpacity: number;
  visible: boolean;
  textColor: string;
  iconColor: string;
  iconUrl: string | null;
  iconPosition: "left" | "right";
  iconSize: number;
  fontSize: number;
  fontWeight: string;
  fontFamily: string;
}

const defaultTransforms: Record<HudObjectKey, ObjectTransform> = {
  title: { x: 0, y: 0, z: 0, scale: 1, bgColor: "#000000", bgOpacity: 0, visible: true, textColor: "#ffffff", iconColor: "#ffffff", iconUrl: null, iconPosition: "left", iconSize: 20, fontSize: 32, fontWeight: "extrabold", fontFamily: "Outfit" },
  description: { x: 0, y: 0, z: 0, scale: 1, bgColor: "#000000", bgOpacity: 0, visible: true, textColor: "#e4e4e7", iconColor: "#e4e4e7", iconUrl: null, iconPosition: "left", iconSize: 16, fontSize: 14, fontWeight: "normal", fontFamily: "Plus Jakarta Sans" },
  timer: { x: 0, y: 0, z: 0, scale: 1, bgColor: "#f59e0b", bgOpacity: 0.1, visible: true, textColor: "#fbbf24", iconColor: "#fbbf24", iconUrl: null, iconPosition: "left", iconSize: 16, fontSize: 12, fontWeight: "bold", fontFamily: "Space Grotesk" },
  button: { x: 0, y: 0, z: 0, scale: 1, bgColor: "#2563eb", bgOpacity: 1, visible: true, textColor: "#ffffff", iconColor: "#ffffff", iconUrl: null, iconPosition: "right", iconSize: 16, fontSize: 14, fontWeight: "bold", fontFamily: "Outfit" },
};

const hexToRgba = (hex: string, opacity: number) => {
  let c = hex.replace("#", "");
  if (c.length === 3) {
    c = c.split("").map((x) => x + x).join("");
  }
  const num = parseInt(c, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};

// 60+ High-impact, stylish, banner-optimized Google Fonts
const FONT_FAMILIES = [
  "Outfit",
  "Poppins",
  "Montserrat",
  "Inter",
  "Bebas Neue",
  "Anton",
  "Oswald",
  "Syncopate",
  "Space Grotesk",
  "Righteous",
  "Playfair Display",
  "Cinzel",
  "Abril Fatface",
  "Lobster",
  "Pacifico",
  "Syne",
  "Plus Jakarta Sans",
  "Sora",
  "Lexend",
  "Unbounded",
  "Chakra Petch",
  "Orbitron",
  "Audiowide",
  "Monoton",
  "Bungee",
  "Bungee Shade",
  "Russo One",
  "Alfa Slab One",
  "Black Ops One",
  "Staatliches",
  "Shrikhand",
  "Boogaloo",
  "Chewy",
  "Luckiest Guy",
  "Bangers",
  "Titan One",
  "Amaranth",
  "Viga",
  "Fugaz One",
  "Saira Stencil One",
  "Satisfy",
  "Great Vibes",
  "Sacramento",
  "Parisienne",
  "Alex Brush",
  "Yellowtail",
  "Kaushan Script",
  "Amatic SC",
  "Caveat",
  "Dancing Script",
  "Fredoka",
  "Comfortaa",
  "Quicksand",
  "Barlow Condensed",
  "Teko",
  "Cinzel Decorative",
  "Marcellus",
  "Prata",
  "Cormorant Garamond",
  "Italiana",
];

// Helper to dynamically load any Google Font on the fly
const loadGoogleFont = (fontName: string) => {
  if (!fontName) return;
  const fontId = `google-font-${fontName.toLowerCase().replace(/\s+/g, "-")}`;
  if (!document.getElementById(fontId)) {
    const link = document.createElement("link");
    link.id = fontId;
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${fontName.replace(/\s+/g, "+")}:ital,wght@0,400;0,600;0,700;0,800;0,900;1,400&display=swap`;
    document.head.appendChild(link);
  }
};

export default function PreviewBannerModal({
  isOpen,
  onClose,
  banner,
  onViewPhoto,
  onEdit,
  bannerPath,
  userDb,
  onUpdated,
}: PreviewBannerModalProps) {
  const [show, setShow] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isPropertiesOpen, setIsPropertiesOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Screen width state for real-time responsive orientation detection
  const [windowWidth, setWindowWidth] = useState<number>(typeof window !== "undefined" ? window.innerWidth : 1200);

  // Interaction trigger mode, action link, text content, and media/display settings state
  const [localIsButtonOnly, setLocalIsButtonOnly] = useState<boolean>(false);
  const [localLinkCategory, setLocalLinkCategory] = useState<string>("open_new_tab");
  const [localLinkUrl, setLocalLinkUrl] = useState<string>("");
  const [localBannerName, setLocalBannerName] = useState<string>("");
  const [localBannerDescription, setLocalBannerDescription] = useState<string>("");
  const [localButtonText, setLocalButtonText] = useState<string>("");
  const [localVideoMuted, setLocalVideoMuted] = useState<boolean>(true);
  const [localMediaFit, setLocalMediaFit] = useState<string>("cover"); // cover, contain, fill
  const [localDisplayMode, setLocalDisplayMode] = useState<string>("both"); // portrait, landscape, both

  // Mobile active tab when properties open ("preview" or "properties")
  const [mobileTab, setMobileTab] = useState<"preview" | "properties">("preview");

  // HUD object selection & transforms (can be null when clicked outside)
  const [selectedObject, setSelectedObject] = useState<HudObjectKey | null>("title");
  const [transforms, setTransforms] = useState<Record<HudObjectKey, ObjectTransform>>(defaultTransforms);

  // Input string state for properties inputs to allow smooth typing (including decimals like '.')
  const [inputValues, setInputValues] = useState<{ x: string; y: string; z: string; scale: string; iconSize: string; fontSize: string }>({
    x: "0",
    y: "0",
    z: "0",
    scale: "1",
    iconSize: "16",
    fontSize: "14",
  });

  // Dropdown toggle states for collapsible sections (Default closed)
  const [isVisibilityOpen, setIsVisibilityOpen] = useState(false);
  const [isTransformOpen, setIsTransformOpen] = useState(false);
  const [isBgOpen, setIsBgOpen] = useState(false);
  const [isTextColorOpen, setIsTextColorOpen] = useState(false);
  const [isIconOpen, setIsIconOpen] = useState(false);

  // Custom Dropdown states for Trigger Type, Link Category, Media Fit, Display Mode, Icon Position, Font Weight, Font Family
  const [isTriggerTypeDropdownOpen, setIsTriggerTypeDropdownOpen] = useState(false);
  const [isLinkCategoryDropdownOpen, setIsLinkCategoryDropdownOpen] = useState(false);
  const [isMediaFitDropdownOpen, setIsMediaFitDropdownOpen] = useState(false);
  const [isDisplayModeDropdownOpen, setIsDisplayModeDropdownOpen] = useState(false);
  const [isIconPositionDropdownOpen, setIsIconPositionDropdownOpen] = useState(false);
  const [isFontWeightDropdownOpen, setIsFontWeightDropdownOpen] = useState(false);
  const [isFontFamilyDropdownOpen, setIsFontFamilyDropdownOpen] = useState(false);

  // Icon browser modal state
  const [isIconBrowserOpen, setIsIconBrowserOpen] = useState(false);

  // Drag-and-Move state
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ initialX: number; initialY: number; startClientX: number; startClientY: number } | null>(null);

  // Resize-by-corner state
  const [isResizing, setIsResizing] = useState(false);
  const resizeStartRef = useRef<{
    initialScale: number;
    startX: number;
    startY: number;
    centerX: number;
    centerY: number;
  } | null>(null);

  // Refs for event listeners to avoid useEffect dependency array size mismatch issues
  const isDraggingRef = useRef(isDragging);
  isDraggingRef.current = isDragging;
  const selectedObjectRef = useRef(selectedObject);
  selectedObjectRef.current = selectedObject;
  const isPropertiesOpenRef = useRef(isPropertiesOpen);
  isPropertiesOpenRef.current = isPropertiesOpen;

  const isResizingRef = useRef(isResizing);
  isResizingRef.current = isResizing;

  // Window resize listener for responsive orientation adaptation
  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Inject master Google Fonts stylesheet for all 60+ stylish banner fonts on mount
  useEffect(() => {
    const masterFontLinkId = "master-google-fonts-banner-preview";
    if (!document.getElementById(masterFontLinkId)) {
      const link = document.createElement("link");
      link.id = masterFontLinkId;
      link.rel = "stylesheet";
      link.href =
        "https://fonts.googleapis.com/css2?family=Abril+Fatface&family=Alfa+Slab+One&family=Alex+Brush&family=Amatic+SC:wght@700&family=Amaranth:wght@700&family=Anton&family=Audiowide&family=Bangers&family=Barlow+Condensed:wght@700&family=Bebas+Neue&family=Black+Ops+One&family=Boogaloo&family=Bungee&family=Bungee+Shade&family=Caveat:wght@700&family=Chewy&family=Chakra+Petch:wght@700&family=Cinzel+Decorative:wght@700&family=Cinzel:wght@700&family=Comfortaa:wght@700&family=Cormorant+Garamond:wght@700&family=Dancing+Script:wght@700&family=Fredoka:wght@600&family=Fugaz+One&family=Great+Vibes&family=Inter:wght@400;600;700;800&family=Italiana&family=Kaushan+Script&family=Lato:wght@400;700&family=Lexend:wght@700&family=Lobster&family=Luckiest+Guy&family=Marcellus&family=Montserrat:wght@400;600;700;800&family=Monoton&family=Open+Sans:wght@400;600;700&family=Orbitron:wght@700&family=Oswald:wght@700&family=Outfit:wght@400;600;700;800&family=Pacifico&family=Parisienne&family=Playfair+Display:wght@700&family=Plus+Jakarta+Sans:wght@700&family=Poppins:wght@400;600;700;800&family=Prata&family=Quicksand:wght@700&family=Righteous&family=Roboto:wght@400;500;700;900&family=Russo+One&family=Sacramento&family=Saira+Stencil+One&family=Satisfy&family=Shrikhand&family=Sora:wght@700&family=Space+Grotesk:wght@700&family=Staatliches&family=Syne:wght@700&family=Syncopate:wght@700&family=Teko:wght@700&family=Titan+One&family=Unbounded:wght@700&family=Viga&family=Yellowtail&display=swap";
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    if (isOpen && banner) {
      setShow(true);
      setLoading(true);
      setIsPropertiesOpen(false); // Always start in pure Preview Mode
      setMobileTab("preview");
      setSelectedObject("title");
      setIsVisibilityOpen(false);
      setIsTransformOpen(false);
      setIsBgOpen(false);
      setIsTextColorOpen(false);
      setIsIconOpen(false);
      setIsTriggerTypeDropdownOpen(false);
      setIsLinkCategoryDropdownOpen(false);
      setIsMediaFitDropdownOpen(false);
      setIsDisplayModeDropdownOpen(false);
      setIsIconPositionDropdownOpen(false);
      setIsFontWeightDropdownOpen(false);
      setIsFontFamilyDropdownOpen(false);
      setSaveSuccess(false);
      setActionMessage(null);

      const trig = String(
        banner.linkTriggerType || banner.link_trigger_type || banner.triggerType || banner.trigger_type || ""
      ).toLowerCase();
      setLocalIsButtonOnly(trig === "button_only");

      const cat = String(
        banner.linkCategory || banner.link_category || banner.linkCategoryVal || banner.category || "open_new_tab"
      );
      setLocalLinkCategory(cat);

      const lk = detectBannerLink(banner) || "";
      setLocalLinkUrl(lk);

      setLocalBannerName(detectBannerName(banner) || "Banner Preview");
      setLocalBannerDescription(detectBannerDescription(banner) || "");
      setLocalButtonText(banner.linkButtonText || banner.link_button_text || banner.buttonText || banner.button_text || "Learn More");

      setLocalVideoMuted(
        banner.videoMuted !== undefined
          ? Boolean(banner.videoMuted)
          : banner.isMuted !== undefined
          ? Boolean(banner.isMuted)
          : true
      );
      setLocalMediaFit(banner.mediaFit || banner.imageFit || "cover");
      setLocalDisplayMode(banner.displayMode || banner.orientation || "both");

      const preExistingIcon = banner.icon || banner.iconUrl || banner.logoUrl || null;

      // Load existing bannerhud if present in banner
      if (banner.bannerhud && Array.isArray(banner.bannerhud) && banner.bannerhud.length > 0) {
        const loadedTransforms = { ...defaultTransforms };
        banner.bannerhud.forEach((item: any) => {
          if (item && item.object && loadedTransforms[item.object as HudObjectKey]) {
            const def = defaultTransforms[item.object as HudObjectKey];
            const loadedFamily = typeof item.fontFamily === "string" ? item.fontFamily : def.fontFamily;
            loadGoogleFont(loadedFamily);

            loadedTransforms[item.object as HudObjectKey] = {
              x: Number(item.x) || 0,
              y: Number(item.y) || 0,
              z: Number(item.z) || 0,
              scale: Math.max(0.05, Number(item.scale) || 1),
              bgColor: typeof item.bgColor === "string" ? item.bgColor : def.bgColor,
              bgOpacity: typeof item.bgOpacity === "number" ? item.bgOpacity : (typeof item.opacity === "number" ? item.opacity : def.bgOpacity),
              visible: typeof item.visible === "boolean" ? item.visible : def.visible,
              textColor: typeof item.textColor === "string" ? item.textColor : def.textColor,
              iconColor: typeof item.iconColor === "string" ? item.iconColor : (typeof item.textColor === "string" ? item.textColor : def.iconColor),
              iconUrl: typeof item.iconUrl === "string" ? item.iconUrl : (item.object === "title" && preExistingIcon ? preExistingIcon : def.iconUrl),
              iconPosition: item.iconPosition === "right" ? "right" : "left",
              iconSize: typeof item.iconSize === "number" ? Math.max(4, item.iconSize) : def.iconSize,
              fontSize: typeof item.fontSize === "number" ? Math.max(6, item.fontSize) : def.fontSize,
              fontWeight: typeof item.fontWeight === "string" ? item.fontWeight : def.fontWeight,
              fontFamily: loadedFamily,
            };
          }
        });
        setTransforms(loadedTransforms);
      } else {
        const initial = { ...defaultTransforms };
        if (preExistingIcon) {
          initial.title = { ...initial.title, iconUrl: preExistingIcon };
        }
        Object.values(initial).forEach((t) => loadGoogleFont(t.fontFamily));
        setTransforms(initial);
      }

      const loadTimer = setTimeout(() => setLoading(false), 250);
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";

      const timer = setTimeout(() => setAnimateIn(true), 20);
      return () => {
        clearTimeout(timer);
        clearTimeout(loadTimer);
      };
    } else {
      setAnimateIn(false);
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      const timer = setTimeout(() => {
        setShow(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen, banner]);

  // Sync input values when selectedObject changes
  useEffect(() => {
    if (selectedObject && transforms[selectedObject]) {
      const t = transforms[selectedObject];
      setInputValues({
        x: String(t.x),
        y: String(t.y),
        z: String(t.z),
        scale: String(t.scale),
        iconSize: String(t.iconSize ?? 16),
        fontSize: String(t.fontSize ?? 14),
      });
      setIsTriggerTypeDropdownOpen(false);
      setIsLinkCategoryDropdownOpen(false);
      setIsMediaFitDropdownOpen(false);
      setIsDisplayModeDropdownOpen(false);
      setIsIconPositionDropdownOpen(false);
      setIsFontWeightDropdownOpen(false);
      setIsFontFamilyDropdownOpen(false);
    }
  }, [selectedObject]);

  // Sync input values when drag/resize finishes
  useEffect(() => {
    if (!isDragging && !isResizing && selectedObject && transforms[selectedObject]) {
      const t = transforms[selectedObject];
      setInputValues({
        x: String(t.x),
        y: String(t.y),
        z: String(t.z),
        scale: String(t.scale),
        iconSize: String(t.iconSize ?? 16),
        fontSize: String(t.fontSize ?? 14),
      });
    }
  }, [isDragging, isResizing, selectedObject]);

  useEffect(() => {
    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

  // Global mouse & touch listeners for Drag-and-Move (using stable [] dependency array)
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current || !selectedObjectRef.current || !isPropertiesOpenRef.current || !dragStartRef.current) return;
      const dx = e.clientX - dragStartRef.current.startClientX;
      const dy = e.clientY - dragStartRef.current.startClientY;

      const newX = Math.round(dragStartRef.current.initialX + dx);
      const newY = Math.round(dragStartRef.current.initialY + dy);

      setTransforms((prev) => ({
        ...prev,
        [selectedObjectRef.current!]: {
          ...prev[selectedObjectRef.current!],
          x: newX,
          y: newY,
        },
      }));
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDraggingRef.current || !selectedObjectRef.current || !isPropertiesOpenRef.current || !dragStartRef.current || e.touches.length === 0) return;
      const touch = e.touches[0];
      const dx = touch.clientX - dragStartRef.current.startClientX;
      const dy = touch.clientY - dragStartRef.current.startClientY;

      const newX = Math.round(dragStartRef.current.initialX + dx);
      const newY = Math.round(dragStartRef.current.initialY + dy);

      setTransforms((prev) => ({
        ...prev,
        [selectedObjectRef.current!]: {
          ...prev[selectedObjectRef.current!],
          x: newX,
          y: newY,
        },
      }));
    };

    const handleDragEnd = () => {
      setIsDragging(false);
      dragStartRef.current = null;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleDragEnd);
    window.addEventListener("touchmove", handleTouchMove);
    window.addEventListener("touchend", handleDragEnd);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleDragEnd);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleDragEnd);
    };
  }, []);

  // Global listeners for Corner Resize (Unbounded) (using stable [] dependency array)
  useEffect(() => {
    const handleResizeMouseMove = (e: MouseEvent) => {
      if (!isResizingRef.current || !resizeStartRef.current || !selectedObjectRef.current || !isPropertiesOpenRef.current) return;
      const { initialScale, startX, startY, centerX, centerY } = resizeStartRef.current;

      const initialDist = Math.hypot(startX - centerX, startY - centerY);
      const currentDist = Math.hypot(e.clientX - centerX, e.clientY - centerY);

      if (initialDist > 5) {
        const ratio = currentDist / initialDist;
        const newScale = Math.round(Math.max(0.05, initialScale * ratio) * 100) / 100;

        setTransforms((prev) => ({
          ...prev,
          [selectedObjectRef.current!]: {
            ...prev[selectedObjectRef.current!],
            scale: newScale,
          },
        }));
      }
    };

    const handleResizeTouchMove = (e: TouchEvent) => {
      if (!isResizingRef.current || !resizeStartRef.current || !selectedObjectRef.current || !isPropertiesOpenRef.current || e.touches.length === 0) return;
      const touch = e.touches[0];
      const { initialScale, startX, startY, centerX, centerY } = resizeStartRef.current;

      const initialDist = Math.hypot(startX - centerX, startY - centerY);
      const currentDist = Math.hypot(touch.clientX - centerX, touch.clientY - centerY);

      if (initialDist > 5) {
        const ratio = currentDist / initialDist;
        const newScale = Math.round(Math.max(0.05, initialScale * ratio) * 100) / 100;

        setTransforms((prev) => ({
          ...prev,
          [selectedObjectRef.current!]: {
            ...prev[selectedObjectRef.current!],
            scale: newScale,
          },
        }));
      }
    };

    const handleResizeEnd = () => {
      setIsResizing(false);
      resizeStartRef.current = null;
    };

    window.addEventListener("mousemove", handleResizeMouseMove);
    window.addEventListener("mouseup", handleResizeEnd);
    window.addEventListener("touchmove", handleResizeTouchMove);
    window.addEventListener("touchend", handleResizeEnd);

    return () => {
      window.removeEventListener("mousemove", handleResizeMouseMove);
      window.removeEventListener("mouseup", handleResizeEnd);
      window.removeEventListener("touchmove", handleResizeTouchMove);
      window.removeEventListener("touchend", handleResizeEnd);
    };
  }, []);

  if (!show || !banner) return null;

  const autoDeleteValue = detectBannerAutoDelete(banner);
  const autoDeleteExpiry =
    autoDeleteValue !== null && autoDeleteValue !== undefined
      ? parseAutoDeleteExpiry(autoDeleteValue, banner.createdAt)
      : null;
  const autoDeleteRemaining = autoDeleteExpiry ? formatRemainingTime(autoDeleteExpiry) : null;

  // Find banner media URL (image or video)
  let bannerMediaUrl: string | null = null;
  let isVideo = false;

  for (const [k, v] of Object.entries(banner)) {
    if (typeof v === "string" && v.trim()) {
      const lowerKey = k.toLowerCase();
      if (/video|media|file|animation|lottie|url/i.test(lowerKey)) {
        if (isVideoUrl(v) || detectImageUrl(v)) {
          bannerMediaUrl = v.trim();
          isVideo = isVideoUrl(bannerMediaUrl);
          if (isVideo) break;
        }
      }
    }
  }

  if (!bannerMediaUrl) {
    const imgOrMedia = findHeaderBannerImage(banner);
    if (imgOrMedia) {
      bannerMediaUrl = imgOrMedia;
      isVideo = isVideoUrl(bannerMediaUrl);
    }
  }

  if (!bannerMediaUrl) {
    for (const val of Object.values(banner)) {
      if (typeof val === "string" && val.trim()) {
        const trimmed = val.trim();
        if (isVideoUrl(trimmed)) {
          bannerMediaUrl = trimmed;
          isVideo = true;
          break;
        }
        if (detectImageUrl(trimmed) && !bannerMediaUrl) {
          bannerMediaUrl = trimmed;
        }
      }
    }
  }

  const targetHref =
    localLinkUrl && (localLinkUrl.startsWith("/") || localLinkUrl.startsWith("http"))
      ? localLinkUrl
      : localLinkUrl
      ? `https://${localLinkUrl}`
      : "";

  const handleBannerClick = async () => {
    if (isPropertiesOpen) return; // Prevent navigation in edit mode
    // If Full Banner Click is enabled (not button_only), clicking banner executes action
    if (!localIsButtonOnly && localLinkUrl && localLinkUrl !== "#") {
      const res = await executeBannerLinkAction(localLinkUrl, localLinkCategory);
      if (res && res.message) {
        setActionMessage(res.message);
        setTimeout(() => setActionMessage(null), 3000);
      }
    }
  };

  const handleInputChange = (prop: keyof ObjectTransform, rawVal: string) => {
    setInputValues((prev) => ({ ...prev, [prop]: rawVal }));

    if (!selectedObject) return;

    if (rawVal === "" || rawVal === "-") {
      setTransforms((prev) => ({
        ...prev,
        [selectedObject]: {
          ...prev[selectedObject],
          [prop]: 0,
        },
      }));
      return;
    }

    const num = parseFloat(rawVal);
    if (!isNaN(num)) {
      const finalVal =
        prop === "scale"
          ? Math.max(0.05, num)
          : prop === "iconSize"
          ? Math.max(4, num)
          : prop === "fontSize"
          ? Math.max(6, num)
          : num;
      setTransforms((prev) => ({
        ...prev,
        [selectedObject]: {
          ...prev[selectedObject],
          [prop]: finalVal,
        },
      }));
    }
  };

  const updateObjectProperty = (key: HudObjectKey, prop: keyof ObjectTransform, value: any) => {
    if (prop === "fontFamily" && typeof value === "string") {
      loadGoogleFont(value);
    }
    setTransforms((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [prop]: value,
      },
    }));
  };

  const resetObjectTransform = (key: HudObjectKey) => {
    setTransforms((prev) => ({
      ...prev,
      [key]: { ...defaultTransforms[key] },
    }));
    setInputValues({
      x: String(defaultTransforms[key].x),
      y: String(defaultTransforms[key].y),
      z: String(defaultTransforms[key].z),
      scale: String(defaultTransforms[key].scale),
      iconSize: String(defaultTransforms[key].iconSize),
      fontSize: String(defaultTransforms[key].fontSize),
    });
  };

  const resetObjectBackground = (key: HudObjectKey) => {
    setTransforms((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        bgColor: defaultTransforms[key].bgColor,
        bgOpacity: defaultTransforms[key].bgOpacity,
      },
    }));
  };

  const resetObjectText = (key: HudObjectKey) => {
    setTransforms((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        textColor: defaultTransforms[key].textColor,
        fontSize: defaultTransforms[key].fontSize,
        fontWeight: defaultTransforms[key].fontWeight,
        fontFamily: defaultTransforms[key].fontFamily,
      },
    }));
    setInputValues((prev) => ({
      ...prev,
      fontSize: String(defaultTransforms[key].fontSize),
    }));
  };

  const resetObjectIcon = (key: HudObjectKey) => {
    const preExistingIcon = banner.icon || banner.iconUrl || banner.logoUrl || null;
    setTransforms((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        iconUrl: key === "title" ? preExistingIcon : defaultTransforms[key].iconUrl,
        iconPosition: defaultTransforms[key].iconPosition,
        iconSize: defaultTransforms[key].iconSize,
      },
    }));
    setInputValues((prev) => ({
      ...prev,
      iconSize: String(defaultTransforms[key].iconSize),
    }));
  };

  const resetAllTransforms = () => {
    const preExistingIcon = banner.icon || banner.iconUrl || banner.logoUrl || null;
    const initial = { ...defaultTransforms };
    if (preExistingIcon) {
      initial.title = { ...initial.title, iconUrl: preExistingIcon };
    }
    setTransforms(initial);
    if (selectedObject) {
      setInputValues({
        x: String(initial[selectedObject].x),
        y: String(initial[selectedObject].y),
        z: String(initial[selectedObject].z),
        scale: String(initial[selectedObject].scale),
        iconSize: String(initial[selectedObject].iconSize),
        fontSize: String(initial[selectedObject].fontSize),
      });
    }
  };

  const handleObjectMouseDown = (e: React.MouseEvent, key: HudObjectKey) => {
    if (!isPropertiesOpen) return; // In preview mode, do not allow dragging or editing
    e.stopPropagation();
    e.preventDefault();
    setSelectedObject(key);

    dragStartRef.current = {
      initialX: transforms[key].x,
      initialY: transforms[key].y,
      startClientX: e.clientX,
      startClientY: e.clientY,
    };
    setIsDragging(true);
  };

  const handleObjectTouchStart = (e: React.TouchEvent, key: HudObjectKey) => {
    if (!isPropertiesOpen) return; // In preview mode, do not allow dragging or editing
    e.stopPropagation();
    if (e.touches.length === 0) return;
    setSelectedObject(key);

    const touch = e.touches[0];
    dragStartRef.current = {
      initialX: transforms[key].x,
      initialY: transforms[key].y,
      startClientX: touch.clientX,
      startClientY: touch.clientY,
    };
    setIsDragging(true);
  };

  const handleResizeStart = (e: React.MouseEvent | React.TouchEvent, key: HudObjectKey) => {
    if (!isPropertiesOpen) return; // In preview mode, do not allow resizing
    e.stopPropagation();
    e.preventDefault();
    setSelectedObject(key);

    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;

    const target = (e.currentTarget as HTMLElement).closest(".hud-item-wrapper") as HTMLElement;
    if (target) {
      const rect = target.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      resizeStartRef.current = {
        initialScale: transforms[key].scale,
        startX: clientX,
        startY: clientY,
        centerX,
        centerY,
      };
      setIsResizing(true);
    }
  };

  const isPortraitMode = localDisplayMode === "portrait" || (localDisplayMode === "both" && windowWidth < 768);

  const getObjectStyle = (key: HudObjectKey): React.CSSProperties => {
    const t = transforms[key];
    const opacity = t.bgOpacity ?? 0;
    const fontWeightMap: Record<string, string> = {
      normal: "400",
      semibold: "600",
      bold: "700",
      extrabold: "800",
    };
    const family = t.fontFamily || "Outfit";
    const mappedFamily = `"${family}", sans-serif`;

    const responsiveMultiplier = isPortraitMode ? 0.65 : 1.0;
    const responsiveFontSize = Math.round((t.fontSize || 14) * responsiveMultiplier);

    return {
      backgroundColor: opacity > 0 ? hexToRgba(t.bgColor || "#000000", opacity) : "transparent",
      padding: opacity > 0 ? (isPortraitMode ? "4px 8px" : "6px 10px") : "0px",
      borderRadius: opacity > 0 ? "6px" : "0px",
      color: t.textColor || "#ffffff",
      fontSize: `${responsiveFontSize}px`,
      fontWeight: fontWeightMap[t.fontWeight] || "700",
      fontFamily: mappedFamily,
    };
  };

  const objectLabels: Record<HudObjectKey, string> = {
    title: "Title",
    description: "Description",
    timer: "Timer Badge",
    button: "CTA Button",
  };

  const currentTransform = selectedObject ? transforms[selectedObject] : null;

  const handleSaveHud = async () => {
    if (!banner || saving) return;
    setSaving(true);
    setSaveSuccess(false);

    const bannerhud = Object.entries(transforms).map(([key, t]) => ({
      object: key,
      x: t.x,
      y: t.y,
      z: t.z,
      scale: t.scale,
      bgColor: t.bgColor,
      bgOpacity: t.bgOpacity,
      visible: t.visible,
      textColor: t.textColor,
      iconColor: t.iconColor,
      iconUrl: t.iconUrl,
      iconPosition: t.iconPosition,
      iconSize: t.iconSize,
      fontSize: t.fontSize,
      fontWeight: t.fontWeight,
      fontFamily: t.fontFamily,
    }));

    const nameKeyToUpdate = banner.nameKey || "name";
    const descKeyToUpdate = banner.descriptionKey || "description";
    const btnTextKeyToUpdate = banner.linkButtonText ? "linkButtonText" : (banner.link_button_text ? "link_button_text" : "buttonText");

    const updatePayload = {
      bannerhud,
      linkTriggerType: localIsButtonOnly ? "button_only" : "entire_banner",
      linkCategory: localLinkCategory,
      link: localLinkUrl,
      [nameKeyToUpdate]: localBannerName,
      [descKeyToUpdate]: localBannerDescription,
      [btnTextKeyToUpdate]: localButtonText,
      videoMuted: localVideoMuted,
      mediaFit: localMediaFit,
      displayMode: localDisplayMode,
    };

    try {
      let savedCount = 0;
      if (userDb && bannerPath) {
        try {
          const pathRef = resolveBannerPathReference(bannerPath, userDb);
          const docRef = pathRef.type === "collection" ? doc(pathRef.ref, banner.id) : doc(userDb, bannerPath, banner.id);
          await setDoc(docRef, updatePayload, { merge: true });
          savedCount++;
        } catch (e) {
          console.warn("Save bannerhud userDb warning:", e);
        }
      }

      if (savedCount === 0 && bannerPath) {
        const docRef = doc(db, bannerPath, banner.id);
        await setDoc(docRef, updatePayload, { merge: true });
      }

      const updatedBanner = { ...banner, ...updatePayload };
      if (onUpdated) {
        onUpdated(updatedBanner);
      }

      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        setIsPropertiesOpen(false); // Return to pure preview mode after saving
      }, 1500);
    } catch (err: any) {
      console.error("Failed to save bannerhud:", err);
      alert(formatFirestoreError(err, "Failed to save banner HUD changes."));
    } finally {
      setSaving(false);
    }
  };

  const renderHudWrapper = (key: HudObjectKey, contentNode: React.ReactNode) => {
    const t = transforms[key];
    if (t.visible === false) return null;

    // If localIsButtonOnly is false, hide the CTA button object from rendering because entire banner is the button
    if (key === "button" && !localIsButtonOnly) {
      return null;
    }

    const posMultiplierX = isPortraitMode ? 0.55 : 1.0;
    const posMultiplierY = isPortraitMode ? 0.80 : 1.0;
    const responsiveX = Math.round(t.x * posMultiplierX);
    const responsiveY = Math.round(t.y * posMultiplierY);
    const responsiveScale = t.scale * (isPortraitMode ? 0.70 : 1.0);
    const isSelected = isPropertiesOpen && selectedObject === key;
    const isThisActive = (isDragging || isResizing) && isSelected;

    return (
      <div
        style={{
          transform: `perspective(1000px) translate3d(${responsiveX}px, ${responsiveY}px, ${t.z}px) scale(${responsiveScale})`,
          transition: isThisActive ? "none" : "transform 0.05s ease-out",
        }}
        className={`hud-item-wrapper relative inline-block select-none ${
          isPropertiesOpen ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
        } ${isSelected ? "ring-1 ring-blue-500 rounded-lg p-1 bg-blue-500/5" : ""}`}
        onMouseDown={(e) => handleObjectMouseDown(e, key)}
        onTouchStart={(e) => handleObjectTouchStart(e, key)}
        onClick={async (e) => {
          e.stopPropagation();
          if (isPropertiesOpen) {
            setSelectedObject(key);
          } else if (key === "button" && localIsButtonOnly && localLinkUrl && localLinkUrl !== "#") {
            const res = await executeBannerLinkAction(localLinkUrl, localLinkCategory);
            if (res && res.message) {
              setActionMessage(res.message);
              setTimeout(() => setActionMessage(null), 3000);
            }
          }
        }}
      >
        {contentNode}

        {/* 4 Corner Resize Handles - Only visible in edit mode when selected */}
        {isPropertiesOpen && isSelected && (
          <>
            {/* Top-Left */}
            <div
              onMouseDown={(e) => handleResizeStart(e, key)}
              onTouchStart={(e) => handleResizeStart(e, key)}
              className="absolute -top-1.5 -left-1.5 w-3.5 h-3.5 bg-blue-500 border-2 border-white rounded-full cursor-nwse-resize shadow-md z-30"
              title="Drag to resize"
            />
            {/* Top-Right */}
            <div
              onMouseDown={(e) => handleResizeStart(e, key)}
              onTouchStart={(e) => handleResizeStart(e, key)}
              className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-blue-500 border-2 border-white rounded-full cursor-nesw-resize shadow-md z-30"
              title="Drag to resize"
            />
            {/* Bottom-Left */}
            <div
              onMouseDown={(e) => handleResizeStart(e, key)}
              onTouchStart={(e) => handleResizeStart(e, key)}
              className="absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 bg-blue-500 border-2 border-white rounded-full cursor-nesw-resize shadow-md z-30"
              title="Drag to resize"
            />
            {/* Bottom-Right */}
            <div
              onMouseDown={(e) => handleResizeStart(e, key)}
              onTouchStart={(e) => handleResizeStart(e, key)}
              className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-blue-500 border-2 border-white rounded-full cursor-nesw-resize shadow-md z-30"
              title="Drag to resize"
            />
          </>
        )}
      </div>
    );
  };

  const selectedCategoryObj = BANNER_LINK_CATEGORIES.find((c) => c.id === localLinkCategory);

  // Determine container aspect ratio and max-width dynamically based on localDisplayMode & windowWidth
  const getDisplayModeWrapperClass = () => {
    if (localDisplayMode === "portrait") {
      return "max-w-xs sm:max-w-sm mx-auto aspect-[9/16]"; // Fixed Portrait phone ratio
    }
    if (localDisplayMode === "landscape") {
      return "max-w-4xl mx-auto aspect-[16/9]"; // Fixed Landscape ratio
    }
    // "both" (Auto Detect Screen Mode in real-time)
    if (windowWidth < 768) {
      return "max-w-xs sm:max-w-sm mx-auto aspect-[9/16]"; // Auto detected as portrait on mobile screens
    }
    return "w-full max-w-4xl aspect-[16/9] sm:aspect-[21/9]"; // Auto detected as landscape on larger screens
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-50 flex flex-col transition-all duration-300 ${
          animateIn ? "bg-[#09090b] backdrop-blur-md" : "bg-black/0 pointer-events-none"
        }`}
        onClick={onClose}
      >
        <div
          className={`w-full h-full bg-[#09090b] overflow-hidden font-sans transform transition-all duration-300 flex flex-col ${
            animateIn
              ? "opacity-100 scale-100 translate-y-0"
              : "opacity-0 scale-95 translate-y-4 pointer-events-none"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div className="flex items-center justify-between px-4 sm:px-10 py-3 border-b border-zinc-800 bg-zinc-900/90 shrink-0 gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
                Banner Preview {isPropertiesOpen ? "(Edit Mode)" : "(Preview Mode)"}
              </h3>
              <p className="text-[11px] text-zinc-400 hidden sm:block">
                {isPropertiesOpen
                  ? "Editing banner HUD properties, text, action & media settings. Click Save Changes when done."
                  : "Live preview mode. Click Edit Banner HUD to make changes."}
              </p>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {actionMessage && (
                <span className="text-xs text-blue-400 font-semibold bg-blue-500/10 border border-blue-500/30 px-2.5 py-1 rounded-md animate-in fade-in">
                  {actionMessage}
                </span>
              )}

              {saveSuccess && (
                <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1 animate-in fade-in">
                  <Check className="w-3.5 h-3.5" />
                  Saved Changes & Exited Edit Mode
                </span>
              )}

              <button
                type="button"
                onClick={() => {
                  if (isPropertiesOpen) {
                    handleSaveHud();
                  } else {
                    setIsPropertiesOpen(true);
                    setMobileTab("properties");
                  }
                }}
                disabled={saving}
                className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5 sm:gap-2 cursor-pointer shadow-md disabled:opacity-50"
              >
                {isPropertiesOpen ? (
                  <>
                    {saving ? (
                      <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>{saving ? "Saving..." : "Save Changes"}</span>
                  </>
                ) : (
                  <>
                    <Pencil className="w-4 h-4" />
                    <span>Edit Banner HUD</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-2 py-1.5 rounded-md text-zinc-400 hover:text-white transition-colors hover:bg-zinc-800 flex items-center justify-center cursor-pointer shrink-0"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Mobile Tab Switcher (Visible only on mobile when properties are open) */}
          {isPropertiesOpen && (
            <div className="flex md:hidden bg-zinc-900 border-b border-zinc-800 px-4 py-2 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMobileTab("preview")}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  mobileTab === "preview"
                    ? "bg-blue-600 text-white"
                    : "bg-zinc-800 text-zinc-300 hover:text-white"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab("properties")}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  mobileTab === "properties"
                    ? "bg-blue-600 text-white"
                    : "bg-zinc-800 text-zinc-300 hover:text-white"
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Properties ({selectedObject ? objectLabels[selectedObject] : "None"})</span>
              </button>
            </div>
          )}

          {/* Modal Body with Clean Responsive Layout: Side-by-Side on Desktop, Tabbed Switcher on Mobile */}
          <div className="flex-1 overflow-hidden bg-[#09090b] flex flex-row relative select-none">
            {/* Properties Sidebar (Docked on Desktop, Full View on Mobile Tab) */}
            {isPropertiesOpen && (
              <div
                className={`w-full md:w-80 h-full border-r border-zinc-800 bg-zinc-900/95 p-4 shrink-0 flex flex-col space-y-3 overflow-y-auto transition-all duration-300 text-xs select-text z-20 ${
                  mobileTab === "properties" ? "flex" : "hidden md:flex"
                }`}
              >
                {/* Properties Header */}
                <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    Properties - {selectedObject ? objectLabels[selectedObject] : "None Selected"}
                  </span>
                  <button
                    type="button"
                    onClick={resetAllTransforms}
                    className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 transition-colors cursor-pointer"
                    title="Reset All Positions"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset All</span>
                  </button>
                </div>

                {/* Banner Interaction Mode / Trigger Type Dropdown */}
                <div className="space-y-1.5 relative bg-zinc-950/80 p-3.5 rounded-lg border border-zinc-800/85">
                  <div className="flex items-center gap-1.5 pb-2 border-b border-zinc-800/80">
                    <LayoutGrid className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="text-xs font-semibold text-zinc-300">Banner Interaction Mode</span>
                  </div>
                  <div className="pt-1 relative">
                    <button
                      type="button"
                      onClick={() => {
                        setIsTriggerTypeDropdownOpen((prev) => !prev);
                        setIsLinkCategoryDropdownOpen(false);
                        setIsMediaFitDropdownOpen(false);
                        setIsDisplayModeDropdownOpen(false);
                        setIsIconPositionDropdownOpen(false);
                        setIsFontFamilyDropdownOpen(false);
                        setIsFontWeightDropdownOpen(false);
                      }}
                      className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white font-medium flex items-center justify-between hover:border-zinc-600 transition-colors cursor-pointer"
                    >
                      <span>{localIsButtonOnly ? "CTA Button Only" : "Entire Banner Click"}</span>
                      <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${isTriggerTypeDropdownOpen ? "rotate-180" : ""}`} />
                    </button>

                    {isTriggerTypeDropdownOpen && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl z-50 overflow-hidden py-1">
                        {BANNER_LINK_TRIGGER_TYPES.map((trig) => (
                          <button
                            key={trig.id}
                            type="button"
                            onClick={() => {
                              setLocalIsButtonOnly(trig.id === "button_only");
                              setIsTriggerTypeDropdownOpen(false);
                            }}
                            className={`w-full px-3.5 py-2.5 text-left text-xs flex items-center justify-between hover:bg-zinc-800 transition-colors cursor-pointer ${
                              (localIsButtonOnly ? "button_only" : "entire_banner") === trig.id ? "text-blue-400 font-semibold bg-blue-500/10" : "text-zinc-300"
                            }`}
                          >
                            <span>{trig.name}</span>
                            {(localIsButtonOnly ? "button_only" : "entire_banner") === trig.id && <Check className="w-3.5 h-3.5 text-blue-400" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] text-zinc-500 leading-relaxed pt-1">
                    {!localIsButtonOnly
                      ? "Entire banner acts as a clickable link. No CTA button is displayed."
                      : "CTA button is rendered as a custom interactive button on the banner."}
                  </p>
                </div>

                {/* Banner Action & Link Settings Section */}
                <div className="space-y-3 bg-zinc-950/80 p-3.5 rounded-lg border border-zinc-800/85">
                  <div className="flex items-center gap-1.5 pb-2 border-b border-zinc-800/80">
                    <Compass className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="text-xs font-semibold text-zinc-300">Click Action & Link</span>
                  </div>

                  {/* Link Category Dropdown */}
                  <div className="space-y-1.5 relative">
                    <label className="text-[11px] font-semibold text-zinc-400">Action Type</label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsLinkCategoryDropdownOpen((prev) => !prev);
                        setIsTriggerTypeDropdownOpen(false);
                        setIsMediaFitDropdownOpen(false);
                        setIsDisplayModeDropdownOpen(false);
                        setIsIconPositionDropdownOpen(false);
                        setIsFontFamilyDropdownOpen(false);
                        setIsFontWeightDropdownOpen(false);
                      }}
                      className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white font-medium flex items-center justify-between hover:border-zinc-600 transition-colors cursor-pointer"
                    >
                      <span className="truncate">{selectedCategoryObj ? selectedCategoryObj.name : "Select Action Type"}</span>
                      <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition-transform shrink-0 ${isLinkCategoryDropdownOpen ? "rotate-180" : ""}`} />
                    </button>

                    {isLinkCategoryDropdownOpen && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl z-50 overflow-hidden py-1 max-h-56 overflow-y-auto">
                        {BANNER_LINK_CATEGORIES.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setLocalLinkCategory(cat.id);
                              setIsLinkCategoryDropdownOpen(false);
                            }}
                            className={`w-full px-3.5 py-2.5 text-left text-xs flex items-center justify-between hover:bg-zinc-800 transition-colors cursor-pointer ${
                              localLinkCategory === cat.id ? "text-blue-400 font-semibold bg-blue-500/10" : "text-zinc-300"
                            }`}
                          >
                            <span>{cat.name}</span>
                            {localLinkCategory === cat.id && <Check className="w-3.5 h-3.5 text-blue-400" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Target URL / Link Input */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-zinc-400">Destination Link / URL</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-zinc-500">
                        <LinkIcon className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="text"
                        value={localLinkUrl}
                        onChange={(e) => setLocalLinkUrl(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white font-mono focus:border-blue-500 focus:outline-none transition-colors"
                        placeholder="https://example.com"
                      />
                    </div>
                  </div>
                </div>

                {/* Media & Display Settings Section */}
                <div className="space-y-3 bg-zinc-950/80 p-3.5 rounded-lg border border-zinc-800/85">
                  <div className="flex items-center gap-1.5 pb-2 border-b border-zinc-800/80">
                    <Maximize2 className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="text-xs font-semibold text-zinc-300">Media & Display Settings</span>
                  </div>

                  {/* Video Sound Toggle (Visible only if isVideo is true) */}
                  {isVideo && (
                    <div className="space-y-1.5">
                      <label className="flex items-center justify-between p-2 rounded-md bg-zinc-900 border border-zinc-800 cursor-pointer hover:border-zinc-700 transition-colors">
                        <span className="text-zinc-300 font-medium flex items-center gap-1.5">
                          {localVideoMuted ? <VolumeX className="w-4 h-4 text-zinc-400" /> : <Volume2 className="w-4 h-4 text-zinc-400" />}
                          <span>Enable Video Sound</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={!localVideoMuted}
                          onChange={(e) => setLocalVideoMuted(!e.target.checked)}
                          className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                        />
                      </label>
                    </div>
                  )}

                  {/* Media Fit Mode (Cover / Contain / Fill) */}
                  <div className="space-y-1.5 relative">
                    <label className="text-[11px] font-semibold text-zinc-400">Media Fit Mode</label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMediaFitDropdownOpen((prev) => !prev);
                        setIsDisplayModeDropdownOpen(false);
                        setIsTriggerTypeDropdownOpen(false);
                        setIsLinkCategoryDropdownOpen(false);
                      }}
                      className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white font-medium flex items-center justify-between hover:border-zinc-600 transition-colors cursor-pointer capitalize"
                    >
                      <span>{localMediaFit}</span>
                      <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${isMediaFitDropdownOpen ? "rotate-180" : ""}`} />
                    </button>

                    {isMediaFitDropdownOpen && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl z-50 overflow-hidden py-1">
                        {[
                          { label: "Cover", value: "cover" },
                          { label: "Contain", value: "contain" },
                          { label: "Fill", value: "fill" },
                        ].map((fit) => (
                          <button
                            key={fit.value}
                            type="button"
                            onClick={() => {
                              setLocalMediaFit(fit.value);
                              setIsMediaFitDropdownOpen(false);
                            }}
                            className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between hover:bg-zinc-800 transition-colors cursor-pointer capitalize ${
                              localMediaFit === fit.value ? "text-blue-400 font-semibold bg-blue-500/10" : "text-zinc-300"
                            }`}
                          >
                            <span>{fit.label}</span>
                            {localMediaFit === fit.value && <Check className="w-3.5 h-3.5 text-blue-400" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Banner Display Mode (Portrait / Landscape / Both) */}
                  <div className="space-y-1.5 relative">
                    <label className="text-[11px] font-semibold text-zinc-400">Display Orientation Mode</label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsDisplayModeDropdownOpen((prev) => !prev);
                        setIsMediaFitDropdownOpen(false);
                        setIsTriggerTypeDropdownOpen(false);
                        setIsLinkCategoryDropdownOpen(false);
                      }}
                      className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white font-medium flex items-center justify-between hover:border-zinc-600 transition-colors cursor-pointer capitalize"
                    >
                      <span className="flex items-center gap-1.5">
                        {localDisplayMode === "portrait" ? <Smartphone className="w-3.5 h-3.5 text-zinc-400" /> : localDisplayMode === "landscape" ? <Monitor className="w-3.5 h-3.5 text-zinc-400" /> : <Split className="w-3.5 h-3.5 text-zinc-400" />}
                        <span>{localDisplayMode === "both" ? "Both (Auto Detect)" : localDisplayMode}</span>
                      </span>
                      <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${isDisplayModeDropdownOpen ? "rotate-180" : ""}`} />
                    </button>

                    {isDisplayModeDropdownOpen && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl z-50 overflow-hidden py-1">
                        {[
                          { label: "Portrait Only", value: "portrait", icon: Smartphone },
                          { label: "Landscape Only", value: "landscape", icon: Monitor },
                          { label: "Both (Auto Detect Screen)", value: "both", icon: Split },
                        ].map((mode) => {
                          const IconComp = mode.icon;
                          return (
                            <button
                              key={mode.value}
                              type="button"
                              onClick={() => {
                                setLocalDisplayMode(mode.value);
                                setIsDisplayModeDropdownOpen(false);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between hover:bg-zinc-800 transition-colors cursor-pointer ${
                                localDisplayMode === mode.value ? "text-blue-400 font-semibold bg-blue-500/10" : "text-zinc-300"
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                <IconComp className="w-3.5 h-3.5 text-zinc-400" />
                                <span>{mode.label}</span>
                              </span>
                              {localDisplayMode === mode.value && <Check className="w-3.5 h-3.5 text-blue-400" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Text Content Editing Section based on selected object */}
                {selectedObject === "title" && (
                  <div className="space-y-2 bg-zinc-950/80 p-3.5 rounded-lg border border-zinc-800/85">
                    <div className="flex items-center gap-1.5 pb-2 border-b border-zinc-800/80">
                      <Type className="w-3.5 h-3.5 text-zinc-400" />
                      <span className="text-xs font-semibold text-zinc-300">Edit Title Text</span>
                    </div>
                    <input
                      type="text"
                      value={localBannerName}
                      onChange={(e) => setLocalBannerName(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white focus:border-blue-500 focus:outline-none transition-colors"
                      placeholder="Enter banner title"
                    />
                  </div>
                )}

                {selectedObject === "description" && (
                  <div className="space-y-2 bg-zinc-950/80 p-3.5 rounded-lg border border-zinc-800/85">
                    <div className="flex items-center gap-1.5 pb-2 border-b border-zinc-800/80">
                      <Type className="w-3.5 h-3.5 text-zinc-400" />
                      <span className="text-xs font-semibold text-zinc-300">Edit Description Text</span>
                    </div>
                    <textarea
                      value={localBannerDescription}
                      onChange={(e) => setLocalBannerDescription(e.target.value)}
                      rows={3}
                      className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white focus:border-blue-500 focus:outline-none transition-colors resize-none"
                      placeholder="Enter banner description"
                    />
                  </div>
                )}

                {selectedObject === "button" && (
                  <div className="space-y-2 bg-zinc-950/80 p-3.5 rounded-lg border border-zinc-800/85">
                    <div className="flex items-center gap-1.5 pb-2 border-b border-zinc-800/80">
                      <Type className="w-3.5 h-3.5 text-zinc-400" />
                      <span className="text-xs font-semibold text-zinc-300">Edit Button Text</span>
                    </div>
                    <input
                      type="text"
                      value={localButtonText}
                      onChange={(e) => setLocalButtonText(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white focus:border-blue-500 focus:outline-none transition-colors"
                      placeholder="Enter button text"
                    />
                  </div>
                )}

                {selectedObject && currentTransform ? (
                  <>
                    {/* 1. Visibility & Display Section */}
                    <div className="space-y-3 bg-zinc-950/80 p-3.5 rounded-lg border border-zinc-800/85">
                      <div
                        onClick={() => setIsVisibilityOpen((prev) => !prev)}
                        className="flex items-center justify-between pb-2 border-b border-zinc-800/80 cursor-pointer select-none group"
                      >
                        <div className="flex items-center gap-1.5">
                          {currentTransform.visible !== false ? (
                            <Eye className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5 text-zinc-500" />
                          )}
                          <span className="text-xs font-semibold text-zinc-300 group-hover:text-white transition-colors">
                            Display & Visibility
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${
                            isVisibilityOpen ? "transform rotate-180" : ""
                          }`}
                        />
                      </div>

                      {isVisibilityOpen && (
                        <div className="space-y-2.5 pt-1 animate-in fade-in duration-200">
                          <label className="flex items-center justify-between p-2 rounded-md bg-zinc-900 border border-zinc-800 cursor-pointer hover:border-zinc-700 transition-colors">
                            <span className="text-zinc-300 font-medium">Show Object</span>
                            <input
                              type="checkbox"
                              checked={currentTransform.visible !== false}
                              onChange={(e) => updateObjectProperty(selectedObject, "visible", e.target.checked)}
                              className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                            />
                          </label>
                          <p className="text-[10px] text-zinc-500 leading-relaxed">
                            When disabled, this element is hidden from the banner preview and runtime display.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* 2. Transform Position & Scale Section */}
                    <div className="space-y-3 bg-zinc-950/80 p-3.5 rounded-lg border border-zinc-800/85">
                      <div
                        onClick={() => setIsTransformOpen((prev) => !prev)}
                        className="flex items-center justify-between pb-2 border-b border-zinc-800/80 cursor-pointer select-none group"
                      >
                        <span className="text-xs font-semibold text-zinc-300 group-hover:text-white transition-colors">
                          Transform Position & Scale
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              resetObjectTransform(selectedObject);
                            }}
                            className="text-[10px] text-zinc-400 hover:text-white flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 transition-colors"
                            title="Reset Transform"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                            <span>Reset</span>
                          </button>
                          <ChevronDown
                            className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${
                              isTransformOpen ? "transform rotate-180" : ""
                            }`}
                          />
                        </div>
                      </div>

                      {isTransformOpen && (
                        <div className="grid grid-cols-2 gap-3 pt-1 animate-in fade-in duration-200">
                          {/* Position X */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-zinc-400">Position X (px)</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={inputValues.x}
                              onChange={(e) => handleInputChange("x", e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-700 rounded-md text-sm text-white font-mono focus:border-blue-500 focus:outline-none transition-colors"
                              placeholder="0"
                            />
                          </div>

                          {/* Position Y */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-zinc-400">Position Y (px)</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={inputValues.y}
                              onChange={(e) => handleInputChange("y", e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-700 rounded-md text-sm text-white font-mono focus:border-blue-500 focus:outline-none transition-colors"
                              placeholder="0"
                            />
                          </div>

                          {/* Position Z */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-zinc-400">Position Z (px)</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={inputValues.z}
                              onChange={(e) => handleInputChange("z", e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-700 rounded-md text-sm text-white font-mono focus:border-blue-500 focus:outline-none transition-colors"
                              placeholder="0"
                            />
                          </div>

                          {/* Scale */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-zinc-400">Scale (x)</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={inputValues.scale}
                              onChange={(e) => handleInputChange("scale", e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-700 rounded-md text-sm text-white font-mono focus:border-blue-500 focus:outline-none transition-colors"
                              placeholder="1"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 3. Background & Color Section */}
                    <div className="space-y-3 bg-zinc-950/80 p-3.5 rounded-lg border border-zinc-800/85">
                      <div
                        onClick={() => setIsBgOpen((prev) => !prev)}
                        className="flex items-center justify-between pb-2 border-b border-zinc-800/80 cursor-pointer select-none group"
                      >
                        <div className="flex items-center gap-1.5">
                          <Palette className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" />
                          <span className="text-xs font-semibold text-zinc-300 group-hover:text-white transition-colors">
                            Background & Color
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              resetObjectBackground(selectedObject);
                            }}
                            className="text-[10px] text-zinc-400 hover:text-white flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 transition-colors"
                            title="Reset Background"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                            <span>Reset</span>
                          </button>
                          <ChevronDown
                            className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${
                              isBgOpen ? "transform rotate-180" : ""
                            }`}
                          />
                        </div>
                      </div>

                      {isBgOpen && (
                        <div className="space-y-3 pt-1 animate-in fade-in duration-200">
                          {/* CSS Color Picker */}
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-semibold text-zinc-400">Background Color</label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={currentTransform.bgColor || "#000000"}
                                onChange={(e) => updateObjectProperty(selectedObject, "bgColor", e.target.value)}
                                className="w-7 h-7 bg-zinc-900 border border-zinc-700 rounded cursor-pointer p-0.5"
                                title="Choose color"
                              />
                              <span className="text-[11px] text-zinc-300 font-mono uppercase">
                                {currentTransform.bgColor || "#000000"}
                              </span>
                            </div>
                          </div>

                          {/* Opacity Range Slider */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <label className="text-[11px] font-semibold text-zinc-400">Opacity</label>
                              <span className="text-[11px] font-mono text-zinc-300">
                                {Math.round((currentTransform.bgOpacity ?? 0) * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min="0"
                              max="1"
                              step="0.05"
                              value={currentTransform.bgOpacity ?? 0}
                              onChange={(e) => updateObjectProperty(selectedObject, "bgOpacity", parseFloat(e.target.value))}
                              className="w-full accent-blue-600 bg-zinc-900 cursor-pointer h-1.5 rounded-lg"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 4. Text Typography & Style Section */}
                    <div className="space-y-3 bg-zinc-950/80 p-3.5 rounded-lg border border-zinc-800/85">
                      <div
                        onClick={() => setIsTextColorOpen((prev) => !prev)}
                        className="flex items-center justify-between pb-2 border-b border-zinc-800/80 cursor-pointer select-none group"
                      >
                        <div className="flex items-center gap-1.5">
                          <Type className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" />
                          <span className="text-xs font-semibold text-zinc-300 group-hover:text-white transition-colors">
                            Text Typography & Style
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              resetObjectText(selectedObject);
                            }}
                            className="text-[10px] text-zinc-400 hover:text-white flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 transition-colors"
                            title="Reset Text Style"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                            <span>Reset</span>
                          </button>
                          <ChevronDown
                            className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${
                              isTextColorOpen ? "transform rotate-180" : ""
                            }`}
                          />
                        </div>
                      </div>

                      {isTextColorOpen && (
                        <div className="space-y-3 pt-1 animate-in fade-in duration-200">
                          {/* Font Color */}
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-semibold text-zinc-400">Font Color</label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={currentTransform.textColor || "#ffffff"}
                                onChange={(e) => updateObjectProperty(selectedObject, "textColor", e.target.value)}
                                className="w-7 h-7 bg-zinc-900 border border-zinc-700 rounded cursor-pointer p-0.5"
                                title="Choose font color"
                              />
                              <span className="text-[11px] text-zinc-300 font-mono uppercase">
                                {currentTransform.textColor || "#ffffff"}
                              </span>
                            </div>
                          </div>

                          {/* Font Size (px) */}
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-semibold text-zinc-400">Font Size (px)</label>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={inputValues.fontSize}
                              onChange={(e) => handleInputChange("fontSize", e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-700 rounded-md text-sm text-white font-mono focus:border-blue-500 focus:outline-none transition-colors"
                              placeholder="14"
                            />
                          </div>

                          {/* Google Font Family Dropdown with Live Font Preview in Each Option */}
                          <div className="space-y-1.5 relative">
                            <label className="text-[11px] font-semibold text-zinc-400">Google Font Family ({FONT_FAMILIES.length} Stylish Fonts)</label>
                            <button
                              type="button"
                              onClick={() => {
                                setIsFontFamilyDropdownOpen((prev) => !prev);
                                setIsFontWeightDropdownOpen(false);
                              }}
                              className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg text-sm text-white font-medium flex items-center justify-between hover:border-zinc-600 transition-colors cursor-pointer"
                            >
                              <span style={{ fontFamily: `"${currentTransform.fontFamily || 'Outfit'}", sans-serif` }}>
                                {currentTransform.fontFamily || "Outfit"}
                              </span>
                              <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform ${isFontFamilyDropdownOpen ? "rotate-180" : ""}`} />
                            </button>

                            {isFontFamilyDropdownOpen && (
                              <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl z-50 overflow-hidden py-1 max-h-64 overflow-y-auto">
                                {FONT_FAMILIES.map((font) => (
                                  <button
                                    key={font}
                                    type="button"
                                    onClick={() => {
                                      updateObjectProperty(selectedObject, "fontFamily", font);
                                      setIsFontFamilyDropdownOpen(false);
                                    }}
                                    className={`w-full px-3.5 py-2.5 text-left text-sm flex items-center justify-between hover:bg-zinc-800 transition-colors cursor-pointer ${
                                      (currentTransform.fontFamily || "Outfit") === font ? "text-blue-400 font-semibold bg-blue-500/10" : "text-zinc-200"
                                    }`}
                                    style={{ fontFamily: `"${font}", sans-serif` }}
                                  >
                                    <span>{font}</span>
                                    {(currentTransform.fontFamily || "Outfit") === font && <Check className="w-4 h-4 text-blue-400" />}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Font Weight Dropdown */}
                          <div className="space-y-1.5 relative">
                            <label className="text-[11px] font-semibold text-zinc-400">Font Weight</label>
                            <button
                              type="button"
                              onClick={() => {
                                setIsFontWeightDropdownOpen((prev) => !prev);
                                setIsFontFamilyDropdownOpen(false);
                              }}
                              className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white font-medium flex items-center justify-between hover:border-zinc-600 transition-colors cursor-pointer"
                            >
                              <span className="capitalize">{currentTransform.fontWeight || "Bold"}</span>
                              <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${isFontWeightDropdownOpen ? "rotate-180" : ""}`} />
                            </button>

                            {isFontWeightDropdownOpen && (
                              <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl z-50 overflow-hidden py-1">
                                {[
                                  { label: "Normal", value: "normal" },
                                  { label: "SemiBold", value: "semibold" },
                                  { label: "Bold", value: "bold" },
                                  { label: "ExtraBold", value: "extrabold" },
                                ].map((item) => (
                                  <button
                                    key={item.value}
                                    type="button"
                                    onClick={() => {
                                      updateObjectProperty(selectedObject, "fontWeight", item.value);
                                      setIsFontWeightDropdownOpen(false);
                                    }}
                                    className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between hover:bg-zinc-800 transition-colors cursor-pointer ${
                                      currentTransform.fontWeight === item.value ? "text-blue-400 font-semibold bg-blue-500/10" : "text-zinc-300"
                                    }`}
                                  >
                                    <span>{item.label}</span>
                                    {currentTransform.fontWeight === item.value && <Check className="w-3.5 h-3.5 text-blue-400" />}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 5. Icon & Position Section */}
                    <div className="space-y-3 bg-zinc-950/80 p-3.5 rounded-lg border border-zinc-800/85">
                      <div
                        onClick={() => setIsIconOpen((prev) => !prev)}
                        className="flex items-center justify-between pb-2 border-b border-zinc-800/80 cursor-pointer select-none group"
                      >
                        <div className="flex items-center gap-1.5">
                          <Smile className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" />
                          <span className="text-xs font-semibold text-zinc-300 group-hover:text-white transition-colors">
                            Icon & Position
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              resetObjectIcon(selectedObject);
                            }}
                            className="text-[10px] text-zinc-400 hover:text-white flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 transition-colors"
                            title="Reset Icon"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                            <span>Reset</span>
                          </button>
                          <ChevronDown
                            className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${
                              isIconOpen ? "transform rotate-180" : ""
                            }`}
                          />
                        </div>
                      </div>

                      {isIconOpen && (
                        <div className="space-y-3 pt-1 animate-in fade-in duration-200">
                          {/* Icon selection / Browse button */}
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-semibold text-zinc-400">Object Icon</label>
                            <div className="flex items-center gap-2">
                              <div className="w-9 h-9 bg-zinc-900 border border-zinc-700 rounded-lg flex items-center justify-center shrink-0 overflow-hidden text-zinc-300">
                                {currentTransform.iconUrl ? (
                                  <img
                                    src={currentTransform.iconUrl}
                                    alt="Icon"
                                    className="w-6 h-6 object-contain"
                                  />
                                ) : selectedObject === "timer" ? (
                                  <Clock className="w-5 h-5" style={{ color: currentTransform.iconColor || currentTransform.textColor || "#fbbf24" }} />
                                ) : selectedObject === "button" ? (
                                  <ExternalLink className="w-5 h-5" style={{ color: currentTransform.iconColor || currentTransform.textColor || "#ffffff" }} />
                                ) : (
                                  <Smile className="w-4 h-4 text-zinc-500" />
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => setIsIconBrowserOpen(true)}
                                className="flex-1 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <span>{currentTransform.iconUrl ? "Change Icon" : "Browse Icon"}</span>
                              </button>
                              {currentTransform.iconUrl && (
                                <button
                                  type="button"
                                  onClick={() => updateObjectProperty(selectedObject, "iconUrl", null)}
                                  className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors"
                                  title="Remove Icon"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Icon Color Picker */}
                          <div className="flex items-center justify-between pt-1">
                            <label className="text-[11px] font-semibold text-zinc-400">Icon Color</label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={currentTransform.iconColor || currentTransform.textColor || "#ffffff"}
                                onChange={(e) => updateObjectProperty(selectedObject, "iconColor", e.target.value)}
                                className="w-7 h-7 bg-zinc-900 border border-zinc-700 rounded cursor-pointer p-0.5"
                                title="Choose icon color"
                              />
                              <span className="text-[11px] text-zinc-300 font-mono uppercase">
                                {currentTransform.iconColor || currentTransform.textColor || "#ffffff"}
                              </span>
                            </div>
                          </div>

                          {/* Icon Size Numerical Input Box */}
                          <div className="space-y-1.5 pt-1">
                            <label className="text-[11px] font-semibold text-zinc-400">Icon Size (px)</label>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={inputValues.iconSize}
                              onChange={(e) => handleInputChange("iconSize", e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-700 rounded-md text-sm text-white font-mono focus:border-blue-500 focus:outline-none transition-colors"
                              placeholder="16"
                            />
                          </div>

                          {/* Fully Custom Dropdown for Icon Position */}
                          <div className="space-y-1.5 pt-1 relative">
                            <label className="text-[11px] font-semibold text-zinc-400">Icon Position</label>
                            <button
                              type="button"
                              onClick={() => {
                                setIsIconPositionDropdownOpen((prev) => !prev);
                                setIsFontFamilyDropdownOpen(false);
                                setIsFontWeightDropdownOpen(false);
                              }}
                              className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white font-medium flex items-center justify-between hover:border-zinc-600 transition-colors cursor-pointer"
                            >
                              <span>{currentTransform.iconPosition === "right" ? "Right" : "Left"}</span>
                              <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${isIconPositionDropdownOpen ? "rotate-180" : ""}`} />
                            </button>

                            {isIconPositionDropdownOpen && (
                              <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl z-50 overflow-hidden py-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateObjectProperty(selectedObject, "iconPosition", "left");
                                    setIsIconPositionDropdownOpen(false);
                                  }}
                                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-zinc-800 transition-colors cursor-pointer ${
                                    currentTransform.iconPosition !== "right" ? "text-blue-400 font-semibold bg-blue-500/10" : "text-zinc-300"
                                  }`}
                                >
                                  <span>Left</span>
                                  {currentTransform.iconPosition !== "right" && <Check className="w-3.5 h-3.5 text-blue-400" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateObjectProperty(selectedObject, "iconPosition", "right");
                                    setIsIconPositionDropdownOpen(false);
                                  }}
                                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-zinc-800 transition-colors cursor-pointer ${
                                    currentTransform.iconPosition === "right" ? "text-blue-400 font-semibold bg-blue-500/10" : "text-zinc-300"
                                  }`}
                                >
                                  <span>Right</span>
                                  {currentTransform.iconPosition === "right" && <Check className="w-3.5 h-3.5 text-blue-400" />}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="py-12 flex flex-col items-center justify-center text-center space-y-2 text-zinc-500">
                    <MousePointerClick className="w-8 h-8 text-zinc-600 animate-pulse" />
                    <p className="text-xs">Click on any banner element (Title, Description, Timer, or Button) to edit its properties.</p>
                  </div>
                )}

                <div className="pt-2 text-[10px] text-zinc-500 text-center italic">
                  Click & drag any element or drag its corner handles to resize.
                </div>
              </div>
            )}

            {/* Main Preview Area */}
            <div
              className={`flex-1 h-full overflow-y-auto p-4 sm:p-6 md:p-8 flex items-center justify-center ${
                isPropertiesOpen && mobileTab !== "preview" ? "hidden md:flex" : "flex"
              }`}
            >
              {loading ? (
                <div className="py-24 flex flex-col items-center justify-center space-y-3">
                  <div className="w-7 h-7 border-2 border-zinc-600 border-t-white rounded-full animate-spin"></div>
                  <p className="text-xs text-zinc-400 font-mono">
                    Generating banner preview...
                  </p>
                </div>
              ) : (
                <div
                  className={`w-full ${getDisplayModeWrapperClass()} border border-zinc-800 bg-zinc-950 rounded-xl shadow-2xl overflow-hidden transition-all duration-300 ${
                    !isPropertiesOpen && localLinkUrl && localLinkUrl !== "#"
                      ? "cursor-pointer hover:border-blue-500/50 transition-colors"
                      : ""
                  }`}
                  onClick={handleBannerClick}
                  title={!isPropertiesOpen && localLinkUrl && localLinkUrl !== "#" ? "Click banner to execute action" : undefined}
                >
                  <div
                    className="relative w-full h-full min-h-[280px] sm:min-h-[380px] bg-zinc-900 overflow-hidden flex items-center justify-center"
                    onClick={(e) => {
                      // Clicking outside HUD objects clears selection focus
                      e.stopPropagation();
                      if (isPropertiesOpen) {
                        setSelectedObject(null);
                        setIsTriggerTypeDropdownOpen(false);
                        setIsLinkCategoryDropdownOpen(false);
                        setIsMediaFitDropdownOpen(false);
                        setIsDisplayModeDropdownOpen(false);
                        setIsIconPositionDropdownOpen(false);
                        setIsFontWeightDropdownOpen(false);
                        setIsFontFamilyDropdownOpen(false);
                      }
                    }}
                  >
                    {bannerMediaUrl ? (
                      isVideo ? (
                        <video
                          src={bannerMediaUrl}
                          autoPlay
                          loop
                          muted={localVideoMuted}
                          playsInline
                          className={`w-full h-full object-${localMediaFit}`}
                        />
                      ) : (
                        <img
                          src={bannerMediaUrl}
                          alt={localBannerName}
                          className={`w-full h-full object-${localMediaFit}`}
                        />
                      )
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-zinc-500 space-y-2">
                        <ImageIcon className="w-12 h-12" />
                        <span className="text-xs font-mono">No Media Found</span>
                      </div>
                    )}

                    {/* Gradient Content Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-6 sm:p-8 flex flex-col justify-end pointer-events-none">
                      <div className="pointer-events-auto space-y-3 max-w-2xl flex flex-col items-start text-left">
                        {/* Timer Badge */}
                        {autoDeleteRemaining &&
                          renderHudWrapper(
                            "timer",
                            (() => {
                              const t = transforms.timer;
                              const iconSize = t.iconSize ?? 16;
                              const iconColor = t.iconColor || t.textColor || "#fbbf24";
                              const iconNode = t.iconUrl ? (
                                <img
                                  src={t.iconUrl}
                                  alt=""
                                  style={{ width: `${iconSize}px`, height: `${iconSize}px` }}
                                  className="object-contain inline-block shrink-0"
                                />
                              ) : (
                                <Clock
                                  className={`shrink-0 ${autoDeleteRemaining.isExpired ? "" : "animate-pulse"}`}
                                  style={{ color: iconColor, width: `${iconSize}px`, height: `${iconSize}px` }}
                                />
                              );
                              return (
                                <div className="flex items-center gap-1.5 pointer-events-none">
                                  <span
                                    style={{
                                      ...getObjectStyle("timer"),
                                      color: t.textColor || "#fbbf24",
                                    }}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md whitespace-nowrap ${
                                      (t.bgOpacity ?? 0) > 0 ? "border border-amber-500/20" : ""
                                    }`}
                                  >
                                    {t.iconPosition === "left" && iconNode}
                                    <span>{autoDeleteRemaining.text}</span>
                                    {t.iconPosition === "right" && iconNode}
                                  </span>
                                </div>
                              );
                            })()
                          )}

                        {/* Title */}
                        {renderHudWrapper(
                          "title",
                          (() => {
                            const t = transforms.title;
                            const iconSize = t.iconSize ?? 20;
                            const iconNode = t.iconUrl ? (
                              <img
                                src={t.iconUrl}
                                alt=""
                                style={{ width: `${iconSize}px`, height: `${iconSize}px` }}
                                className="object-contain shrink-0 inline-block"
                              />
                            ) : null;
                            return (
                              <h4
                                style={{
                                  ...getObjectStyle("title"),
                                  color: t.textColor || "#ffffff",
                                }}
                                className="tracking-tight drop-shadow-md inline-flex items-center gap-1.5 whitespace-nowrap"
                              >
                                {t.iconPosition === "left" && iconNode}
                                <span>{localBannerName}</span>
                                {t.iconPosition === "right" && iconNode}
                              </h4>
                            );
                          })()
                        )}

                        {/* Description */}
                        {localBannerDescription &&
                          renderHudWrapper(
                            "description",
                            (() => {
                              const t = transforms.description;
                              const iconSize = t.iconSize ?? 16;
                              const iconNode = t.iconUrl ? (
                                <img
                                  src={t.iconUrl}
                                  alt=""
                                  style={{ width: `${iconSize}px`, height: `${iconSize}px` }}
                                  className="object-contain shrink-0 inline-block"
                                />
                              ) : null;
                              return (
                                <p
                                  style={{
                                    ...getObjectStyle("description"),
                                    color: t.textColor || "#e4e4e7",
                                  }}
                                  className="max-w-xl drop-shadow inline-flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  {t.iconPosition === "left" && iconNode}
                                  <span>{localBannerDescription}</span>
                                  {t.iconPosition === "right" && iconNode}
                                </p>
                              );
                            })()
                          )}

                        {/* CTA Button */}
                        {(localIsButtonOnly || (localLinkUrl && localLinkUrl !== "#") || localButtonText) &&
                          renderHudWrapper(
                            "button",
                            (() => {
                              const t = transforms.button;
                              const iconSize = t.iconSize ?? 16;
                              const iconColor = t.iconColor || t.textColor || "#ffffff";
                              const iconNode = t.iconUrl ? (
                                <img
                                  src={t.iconUrl}
                                  alt=""
                                  style={{ width: `${iconSize}px`, height: `${iconSize}px` }}
                                  className="object-contain shrink-0 inline-block"
                                />
                              ) : (
                                <ExternalLink
                                  className="shrink-0"
                                  style={{ color: iconColor, width: `${iconSize}px`, height: `${iconSize}px` }}
                                />
                              );
                              return (
                                <div className="flex items-center gap-2 pointer-events-none">
                                  <button
                                    type="button"
                                    style={{
                                      ...getObjectStyle("button"),
                                      color: t.textColor || "#ffffff",
                                    }}
                                    className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg transition-colors shadow-md whitespace-nowrap ${
                                      (t.bgOpacity ?? 0) > 0 ? "" : "bg-transparent hover:bg-white/10"
                                    }`}
                                  >
                                    {t.iconPosition === "left" && iconNode}
                                    <span>{localButtonText}</span>
                                    {t.iconPosition === "right" && iconNode}
                                  </button>
                                </div>
                              );
                            })()
                          )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Icon Browser Modal rendered separately at root level to prevent event bubbling */}
      <IconBrowserModal
        isOpen={isIconBrowserOpen}
        onClose={() => setIsIconBrowserOpen(false)}
        onSelectIcon={(svgUrl) => {
          if (selectedObject) {
            updateObjectProperty(selectedObject, "iconUrl", svgUrl);
          }
          setIsIconBrowserOpen(false);
        }}
      />
    </>
  );
}

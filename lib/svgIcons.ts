/**
 * SVG Icons Service & Online Fetcher for Bengal Admin
 *
 * Combines 8,700+ high-quality open-source vector icons from Lucide and Tabler icon sets
 * via jsDelivr CDN and generates inline data URIs (`data:image/svg+xml;utf8,...`).
 * Preserves full multi-color and colorful SVG styling while rendering monochrome line icons in crisp white.
 */

export interface OnlineSvgIcon {
  id: string; // e.g. "lucide:database" or "tabler:user"
  prefix: string; // e.g. "lucide"
  name: string; // e.g. "database"
  title: string;
  svgUrl: string;
}

let cachedIcons: Record<string, { body: string }> = {};
let isLoaded = false;

async function loadAllIcons(): Promise<Record<string, { body: string }>> {
  if (isLoaded) return cachedIcons;
  try {
    const [lucideRes, tablerRes] = await Promise.all([
      fetch("https://cdn.jsdelivr.net/npm/@iconify-json/lucide@latest/icons.json"),
      fetch("https://cdn.jsdelivr.net/npm/@iconify-json/tabler@latest/icons.json"),
    ]);

    if (lucideRes.ok) {
      const data = await lucideRes.json();
      if (data && data.icons) {
        for (const [key, val] of Object.entries(data.icons)) {
          cachedIcons[`lucide:${key}`] = val as { body: string };
        }
      }
    }

    if (tablerRes.ok) {
      const data = await tablerRes.json();
      if (data && data.icons) {
        for (const [key, val] of Object.entries(data.icons)) {
          cachedIcons[`tabler:${key}`] = val as { body: string };
        }
      }
    }

    isLoaded = true;
  } catch (err) {
    console.error("Error loading icon datasets from CDN:", err);
  }
  return cachedIcons;
}

/**
 * Searches online SVG icons dynamically across 8,700+ icons and generates instant Data URIs.
 * Preserves original colors for colorful/multi-color icons.
 * @param query Keyword search term (e.g. "database", "user", "shield", "home")
 * @param limit Maximum results to return (default: 200)
 */
export async function searchOnlineIcons(
  query: string,
  limit: number = 200
): Promise<OnlineSvgIcon[]> {
  const iconsMap = await loadAllIcons();
  const searchQuery = query && query.trim() ? query.trim().toLowerCase() : "";

  const entries = Object.entries(iconsMap);
  const filtered = entries.filter(([id]) => {
    if (!searchQuery || searchQuery === "ui") return true;
    const name = id.split(":")[1] || id;
    return name.toLowerCase().includes(searchQuery);
  });

  const matched = filtered.slice(0, limit);

  return matched.map(([id, iconData]) => {
    const parts = id.split(":");
    const prefix = parts[0] || "lucide";
    const name = parts[1] || parts[0];

    const formattedTitle = name
      .replace(/-/g, " ")
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");

    const rawBody = iconData.body || "";
    const hasExplicitColors =
      /fill="(?!none|currentColor)[^"]+"/i.test(rawBody) ||
      /stroke="(?!none|currentColor)[^"]+"/i.test(rawBody);

    const body = hasExplicitColors
      ? rawBody
      : rawBody
          .replace(/stroke="currentColor"/g, 'stroke="white"')
          .replace(/fill="currentColor"/g, 'fill="white"');

    const svgString = hasExplicitColors
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">${body}</svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

    const svgUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svgString)}`;

    return {
      id,
      prefix,
      name,
      title: formattedTitle,
      svgUrl,
    };
  });
}

/**
 * Generates an SVG image URL for an icon dynamically.
 */
export function getSvgIconUrl(
  prefix: string,
  name: string,
  color: string = "white"
): string {
  const cleanPrefix = prefix || "lucide";
  const cleanName = name || "folder";
  return `https://api.iconify.design/${cleanPrefix}/${cleanName}.svg?width=24&height=24&color=${encodeURIComponent(
    color
  )}`;
}

/**
 * Fetches the raw SVG XML string of an online icon dynamically.
 */
export async function fetchRawSvgContent(
  prefix: string,
  name: string
): Promise<string> {
  try {
    const iconsMap = await loadAllIcons();
    const key = `${prefix || "lucide"}:${name || "folder"}`;
    const iconData = iconsMap[key] || iconsMap[`lucide:${name}`];
    if (iconData && iconData.body) {
      const rawBody = iconData.body;
      const hasExplicitColors =
        /fill="(?!none|currentColor)[^"]+"/i.test(rawBody) ||
        /stroke="(?!none|currentColor)[^"]+"/i.test(rawBody);
      const body = hasExplicitColors
        ? rawBody
        : rawBody
            .replace(/stroke="currentColor"/g, 'stroke="white"')
            .replace(/fill="currentColor"/g, 'fill="white"');

      return hasExplicitColors
        ? `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">${body}</svg>`
        : `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z"/><path d="m3 9 2.45-4.9A2 2 0 0 1 7.24 3h9.52a2 2 0 0 1 1.79 1.1L21 9"/></svg>`;
  } catch (err) {
    console.error("Error fetching raw SVG content:", err);
    return "";
  }
}

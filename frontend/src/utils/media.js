/** Build a public URL for a stored profile image path or use API-provided absolute URL. */
export function profileImageUrl(pathOrUrl) {
  if (!pathOrUrl) return null;

  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }

  const apiBase = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";
  const origin = apiBase.replace(/\/api\/?$/, "");

  return `${origin}/storage/${pathOrUrl.replace(/^\/+/, "")}`;
}

export function withCacheBust(url) {
  if (!url || url.startsWith("blob:")) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}v=${Date.now()}`;
}

/** Wait until the browser can load the image URL (avoids swapping before storage is ready). */
export function preloadImageUrl(url) {
  return new Promise((resolve, reject) => {
    if (!url) {
      reject(new Error("Missing image URL"));
      return;
    }
    const img = new Image();
    img.onload = () => resolve(url);
    img.onerror = () => reject(new Error("Image failed to load"));
    img.src = withCacheBust(url);
  });
}

/** Prefer `profile_image_url` from API when present (correct production APP_URL). */
export function resolveProfileImage(userOrPath) {
  if (!userOrPath) return null;

  if (typeof userOrPath === "object") {
    if (userOrPath.profile_image_url) {
      return userOrPath.profile_image_url;
    }
    return profileImageUrl(userOrPath.profile_image);
  }

  return profileImageUrl(userOrPath);
}

const AVATAR_COLORS = [
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#ef4444",
  "#14b8a6",
];

export function avatarColorForName(name = "") {
  let hash = 0;

  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }

  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

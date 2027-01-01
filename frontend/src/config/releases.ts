/** İndirilebilir uygulama paketleri. Adres sabittir, tarayıcıdan değiştirilemez. */
const GITHUB_REPO = "beyzanurrozkann/Job_guard";

export const RELEASES_PAGE_URL = `https://github.com/${GITHUB_REPO}/releases`;
export const LATEST_RELEASE_API_URL = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
export const FALLBACK_VERSION = "v1.0.0";

export const RELEASE_ASSETS = {
  android: "IlanKontrol-Android.apk",
  windows: "IlanKontrol-Windows.zip",
  ios: "IlanKontrol-iOS.ipa",
} as const;

export function downloadUrl(assetName: string): string {
  return `${RELEASES_PAGE_URL}/latest/download/${assetName}`;
}

export function formatBytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

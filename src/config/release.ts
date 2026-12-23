export interface ReleaseConfig {
  /** Direct download URL for the signed Android APK file. */
  apkUrl: string;
  /** GitHub release page URL as an accessible fallback link. */
  releasePageUrl: string;
  /** Suggested filename presented when the browser initiates download. */
  apkFilename: string;
  /** True because the v1.0.0 APK release is live on GitHub. */
  apkAvailable: boolean;
  /** Release version label. */
  version: string;
  /** Package file size label. */
  fileSize: string;
  /** Minimum supported Android OS version. */
  minAndroid: string;
  /** Architecture compatibility label. */
  architecture: string;
  /** Release channel label. */
  channel: string;
}

export const RELEASE_CONFIG: ReleaseConfig = {
  apkUrl:
    'https://github.com/Rahul2k6/Chithrika-release/releases/download/v1.0.0/chithrika.apk',
  releasePageUrl:
    'https://github.com/Rahul2k6/Chithrika-release/releases/tag/v1.0.0',
  apkFilename: 'chithrika.apk',
  apkAvailable: true,
  version: 'v1.0.0',
  fileSize: 'Android APK',
  minAndroid: 'Android 10+',
  architecture: 'arm64-v8a',
  channel: 'GitHub Direct Release',
};

export function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

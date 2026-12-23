# Chithrika Android APK Directory

Place the signed Chithrika Android APK file in this folder as:

```text
public/downloads/chithrika.apk
```

Then update `src/config/release.ts`:

- Set `apkAvailable` to `true`
- Update `version` (for example `"1.0.0"`)
- Update `fileSize` (for example `"84 MB"`)
- Optionally replace `apkUrl` with an external HTTPS release URL if hosting the binary outside this web app

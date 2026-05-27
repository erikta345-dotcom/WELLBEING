# CloudFront Signed URLs — Implementation Plan

## Problem

CloudFront distribution `https://d6xpyia01b0ek.cloudfront.net/` is **public**.
Any URL (video, thumbnail, encrypted `.oroi` file) is accessible to anyone who knows the path.
No authentication is enforced at the CDN layer.

---

## Recommended Approach: Backend-Signed URLs

The Laravel backend already authenticates users via login.
It should also be the authority for vending time-limited CloudFront URLs.
AWS credentials and the CloudFront private key **never leave the server**.

> **Do NOT use S3 presigned URLs** (`s3-get-url` in `src/main/index.js:247`).
> Those bypass CloudFront entirely, lose CDN edge caching, and expose S3 directly.

---

## Architecture

```
[Electron renderer]
    → cdnUrl(path)              ← TODAY: returns public https://d6xpyia01b0ek.cloudfront.net/data/{path}

[Electron renderer]
    → window.oRoi.signedUrl(path)    ← FUTURE
        → IPC → [Electron main]
            → POST /api/oroitv/sign-url  { path }   (authenticated with user token)
                → [Laravel]
                    → CloudFrontUrlSigner::sign(path, expiry=+1h)
                    → returns { signed_url, expires_at }
            → cache by path until expires_at - 5min
            → return signed_url
```

---

## AWS Side: One-Time Setup

### 1. Create a CloudFront Key Group

In AWS Console → CloudFront → Key management → Public keys:
1. Generate RSA-2048 key pair locally:
   ```bash
   openssl genrsa -out cloudfront_private.pem 2048
   openssl rsa -in cloudfront_private.pem -pubout -out cloudfront_public.pem
   ```
2. Upload `cloudfront_public.pem` → note the **Key Pair ID** (format: `KXXXXXXXXXXXXXXX`)
3. Create a Key Group containing that public key → note the **Key Group ID**

### 2. Restrict the CloudFront Distribution

In AWS Console → CloudFront → Distribution → Behaviors → Default (*):
- **Restrict viewer access**: Yes
- **Trusted authorization type**: Trusted key groups
- **Trusted key groups**: select the key group created above

> After this change, unsigned URLs return HTTP 403. **Do not apply until the signing code is deployed and tested.**

### 3. Store the Private Key

On the Laravel server (Docker container), add to `.env`:
```
CLOUDFRONT_KEY_PAIR_ID=KXXXXXXXXXXXXXXX
CLOUDFRONT_PRIVATE_KEY_PATH=/run/secrets/cloudfront_private.pem
CLOUDFRONT_URL_TTL=3600
```

Mount `cloudfront_private.pem` as a Docker secret, not as a volume bind-mount from the repo.

---

## Backend: Laravel Changes

### Install AWS SDK (if not present)

```bash
composer require aws/aws-sdk-php
```

### New endpoint: `POST /api/oroitv/sign-url`

File: `app/Http/Controllers/Api/OroiTVApiController.php`

```php
use Aws\CloudFront\CloudFrontClient;

public function signUrl(Request $request): JsonResponse
{
    $path = ltrim($request->input('path', ''), '/');
    if (!$path) return response()->json(['error' => 'missing path'], 400);

    $ttl     = (int) env('CLOUDFRONT_URL_TTL', 3600);
    $expires = time() + $ttl;

    $cf = new CloudFrontClient([
        'region'  => 'us-east-1',  // CloudFront is always us-east-1
        'version' => 'latest',
    ]);

    $signedUrl = $cf->getSignedUrl([
        'url'         => 'https://d6xpyia01b0ek.cloudfront.net/' . rawurlencode($path),
        'key_pair_id' => env('CLOUDFRONT_KEY_PAIR_ID'),
        'private_key' => file_get_contents(env('CLOUDFRONT_PRIVATE_KEY_PATH')),
        'expires'     => $expires,
    ]);

    return response()->json(['signed_url' => $signedUrl, 'expires_at' => $expires]);
}
```

Add to `routes/api.php` (behind auth middleware):
```php
Route::middleware('auth:sanctum')->post('/oroitv/sign-url', [OroiTVApiController::class, 'signUrl']);
```

If the API currently uses token-based auth (not Sanctum), use whatever middleware already protects `/api/oroitv/*`.

---

## Electron Main Process: `src/main/index.js`

### Add IPC handler `cdn-sign-url`

```js
// Signed URL cache: path → { url, expiresAt }
const signedUrlCache = new Map()

ipcMain.handle('cdn-sign-url', async (_, path) => {
  const cached = signedUrlCache.get(path)
  // Serve from cache if more than 5 min left
  if (cached && cached.expiresAt - Date.now() / 1000 > 300) return cached.url

  try {
    const res  = await apiFetch('/api/oroitv/sign-url', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ path }),
    })
    signedUrlCache.set(path, { url: res.signed_url, expiresAt: res.expires_at })
    return res.signed_url
  } catch (e) {
    console.error('[CDN] sign-url failed:', e.message)
    return null
  }
})
```

### Expose to renderer via preload

In `src/preload/index.js`, add to the `oRoi` API object:
```js
signedUrl: (path) => ipcRenderer.invoke('cdn-sign-url', path),
```

---

## Frontend: `src/renderer/src/lib/utils.js`

Replace the synchronous `cdnUrl()` with an async version:

```js
// Async — use for video URLs and thumbnails
export async function signedCdnUrl(path) {
  if (!path) return null
  if (path.startsWith('http')) return path
  const signed = await window.oRoi.signedUrl(path)
  return signed ?? cdnUrl(path)  // fallback to public URL during migration
}
```

Keep `cdnUrl()` as-is during the transition period.

---

## Frontend: Call Sites to Update

| File | Line (approx.) | Change |
|------|----------------|--------|
| `VideoGrid.jsx` | ~96 | `const videoUrl = v.url ?? await signedCdnUrl(v.video_path)` |
| `VideoGrid.jsx` | ~200 | thumbnail `<img src>` — use `useState` + `useEffect` to resolve signed URL |
| `CategoryGrid.jsx` | ~45 | same pattern for category thumbnails |
| `NavGrid.jsx` | ~58 | same pattern |
| `App.jsx` | ~107 | `const cdnSrc = video.url ?? await signedCdnUrl(video.video_path)` |

### Thumbnail pattern (React component)

Because `src` needs a URL but `signedCdnUrl` is async, use a state hook:

```jsx
function SignedImg({ path, ...props }) {
  const [src, setSrc] = useState(null)
  useEffect(() => {
    if (!path) return
    signedCdnUrl(path).then(setSrc)
  }, [path])
  return src ? <img src={src} {...props} /> : null
}
```

Replace all `<img src={cdnUrl(x.thumbnail)} ...>` with `<SignedImg path={x.thumbnail} ...>`.

---

## Download: `src/main/index.js` `download-video` handler

Currently calls `cdnUrl(video_path)` to get the fetch URL.
Replace with `cdn-sign-url` before starting the download fetch.

---

## Migration Sequence

1. **Deploy backend** endpoint + unit-test it returns valid signed URLs.
2. **Deploy Electron** IPC handler + preload, keep `cdnUrl()` fallback in `signedCdnUrl()`.
3. **Test** with CloudFront still public — signed URLs work, fallback works.
4. **Restrict CloudFront** distribution (flip Restrict viewer access to Yes).
5. **Verify** unsigned requests return 403, signed requests succeed.
6. **Remove** `cdnUrl()` fallback from `signedCdnUrl()` once confirmed working.

---

## Security Notes

- The 1-hour TTL (`CLOUDFRONT_URL_TTL=3600`) means a URL leaked after playback starts expires within an hour. Tune down to 600s (10 min) for stricter control if latency budget allows.
- The Electron-side cache invalidates 5 minutes before expiry — avoids mid-stream expiry during long videos.
- The `s3-get-url` IPC handler (`src/main/index.js:247`) can be removed once CloudFront signing is live — it was a stopgap and bypasses the CDN.
- Never embed the CloudFront private key in the Electron app bundle. It must live only on the server.

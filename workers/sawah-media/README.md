# Sawah Media Delivery Worker (`sawah-media`)

High-performance, secure Cloudflare Worker for delivering contemporary artwork and product framing photography from Backblaze B2 private object storage to Sawah customers worldwide.

Adapted from the official Backblaze Cloudflare integration ([backblaze-b2-samples/cloudflare-b2](https://github.com/backblaze-b2-samples/cloudflare-b2)) and hardened specifically for the Sawah lifestyle brand.

---

## 1. Architectural Overview

```
                      +---------------------------------------+
                      |           End User / Browser          |
                      +---------------------------------------+
                                          |
                              GET /products/example.jpg
                                          v
                      +---------------------------------------+
                      |         Cloudflare Edge CDN           |
                      |   (Global Edge Cache: 24h - 7d)       |
                      +---------------------------------------+
                                          |
                               (On cache miss only)
                                          v
                      +---------------------------------------+
                      |       sawah-media Cloudflare Worker   |
                      |  - Rejects non-GET/HEAD methods       |
                      |  - Blocks directory traversal         |
                      |  - Blocks bucket listing              |
                      |  - Signs S3 SigV4 with restricted key |
                      |  - Masks raw XML error payloads       |
                      |  - Strips internal B2/S3 headers      |
                      +---------------------------------------+
                                          |
                                Signed S3 HTTPS Request
                                          v
                      +---------------------------------------+
                      |   Backblaze B2 EU Central S3 API      |
                      |   (sawah-product-media bucket)        |
                      +---------------------------------------+
```

### Key Architectural Guarantees:
- **Zero Public Bucket Exposure:** The `sawah-product-media` bucket remains completely **private**. No anonymous S3 access is granted.
- **Strict Single-Bucket Isolation:** The worker is strictly bound to `sawah-product-media`. It is impossible for callers to reach other buckets, such as `sawah-customer-artworks`.
- **Bandwidth Alliance Cost Savings:** All egress between Backblaze B2 and Cloudflare is free of charge under the Cloudflare Bandwidth Alliance.
- **Edge Caching:** Cache-Control headers ensure images are cached at Cloudflare edge data centers, offloading traffic from Backblaze.

---

## 2. Configuration & Security

### Environment Variables & Secrets

| Variable | Scope | Description |
|---|---|---|
| `B2_APPLICATION_KEY_ID` | Worker Variable (`wrangler.toml`) | Restricted application key ID for `sawah-product-read` |
| `B2_APPLICATION_KEY` | **Encrypted Cloudflare Secret** | Read-only application key secret (NEVER placed in code or git) |
| `B2_ENDPOINT` | Worker Variable (`wrangler.toml`) | `s3.eu-central-003.backblazeb2.com` |
| `BUCKET_NAME` | Worker Variable (`wrangler.toml`) | `sawah-product-media` (fixed) |
| `ALLOW_LIST_BUCKET` | Worker Variable (`wrangler.toml`) | `false` (anonymous listing forbidden) |
| `RCLONE_DOWNLOAD` | Worker Variable (`wrangler.toml`) | `false` |

### Credential Handling:
- The secret `B2_APPLICATION_KEY` is provisioned exclusively using Cloudflare encrypted secrets (`wrangler secret put B2_APPLICATION_KEY`) or in `.dev.vars` for local testing.
- Both `.dev.vars` and `.wrangler/` are strictly ignored by `.gitignore`.

---

## 3. Backblaze Bucket Configuration

For optimal edge caching, configure the `sawah-product-media` bucket in the Backblaze B2 web console:

1. Log in to your Backblaze account.
2. Under **B2 Cloud Storage**, select **Buckets**.
3. Locate `sawah-product-media` and click **Bucket Settings**.
4. Set **Bucket Info** to:
   ```json
   {"Cache-Control": "public, max-age=86400"}
   ```
5. Click **Update Bucket**.

*Note: Do NOT apply public Cache-Control to the private `sawah-customer-artworks` bucket.*

---

## 4. Local Development & Testing

Inside the `workers/sawah-media/` directory:

### Run Unit Tests
```bash
npm install
npm test
```

### Run Typecheck
```bash
npm run check
```

### Local Dev Server
1. Copy the template:
   ```bash
   cp .dev.vars.example .dev.vars
   ```
2. Open `.dev.vars` and insert your restricted `sawah-product-read` key ID and key secret.
3. Start the local worker:
   ```bash
   npm run dev
   ```
4. Access test images locally:
   ```
   http://localhost:8787/products/sample.jpg
   ```

---

## 5. Deployment Instructions

### Step 1: Authenticate with Cloudflare
```bash
npx wrangler login
# Verify active account:
npx wrangler whoami
```

### Step 2: Set the Application Key Secret
Upload the secret safely into Cloudflare's encrypted storage (do not write it into any file):
```bash
npx wrangler secret put B2_APPLICATION_KEY
# When prompted, paste the sawah-product-read application key
```

### Step 3: Set Key ID in `wrangler.toml`
In `wrangler.toml`, set `B2_APPLICATION_KEY_ID`:
```toml
B2_APPLICATION_KEY_ID = "<YOUR_SAWAH_PRODUCT_READ_KEY_ID>"
```

### Step 4: Deploy to Cloudflare
```bash
npx wrangler deploy
```

Once deployed, the worker will be accessible at:
```
https://sawah-media.<your-workers-subdomain>.workers.dev/products/frame-a4-black.jpg
```

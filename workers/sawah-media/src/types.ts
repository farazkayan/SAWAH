/**
 * Environment bindings and configurations for Sawah Media Cloudflare Worker
 */

export interface Env {
  /** The application key ID for the restricted sawah-product-read key */
  B2_APPLICATION_KEY_ID: string;

  /** Secret variable: Application key for sawah-product-read (never committed or exposed) */
  B2_APPLICATION_KEY: string;

  /** S3-compatible Backblaze endpoint (e.g. s3.eu-central-003.backblazeb2.com) */
  B2_ENDPOINT: string;

  /** Fixed bucket name: sawah-product-media */
  BUCKET_NAME: string;

  /** Set to "false" to disable bucket listing */
  ALLOW_LIST_BUCKET?: string | boolean;

  /** Set to "false" since rclone is not used */
  RCLONE_DOWNLOAD?: string | boolean;

  /** Optional list of headers to sign */
  ALLOWED_HEADERS?: string[];

  /** Optional B2 region override (defaults to endpoint region, e.g. eu-central-003) */
  B2_REGION?: string;
}

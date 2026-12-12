# Public media storage migration (preparation only, 2026-12-08)

## Baseline and monitoring
- GitHub repository reported approximately 774 MiB; tracked tree at aab14c30 approximately 381 MiB, of which raster/media image directories account for about 277 MiB. Latest successful Pages archive (run 47999835484) was 525,269,761 bytes compressed. These are different metrics; none is a direct measurement of the deployed uncompressed site.
- Every validation build now reports exact _site bytes and prepares a checksum inventory of already published raster images and videos. The production deployment reports exact _site bytes after German audio generation and packaging. Early alerts at 700 MB, critical at 850 MB, limit alert at 1,000 MB. These are monitoring thresholds; GitHub's own enforcement remains authoritative.
- Monitor actual production trend and R2 account-wide usage. Source: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits

## Phase 1 — private dry-run inventory (this PR)
The generated public-media-migration.json contains only allowlisted published raster/video object keys, original URL paths, byte counts, SHA-256 and MIME type. It deliberately excludes generated audio, SVG/active content, private records, JSON, credentials, drafts and source files. It does not upload data or write URLs.

## Phase 2 — account prerequisite and test
Verify R2 subscription and zone ownership, account-wide storage/operation usage, cost policy, and permission for a dedicated public-media-only Standard bucket. Do not activate a subscription or expose bucket contents without owner approval. Cloudflare R2 includes free usage but can bill overages; no assumption of a hard spending cap. Use a scoped token limited to this bucket, kept in secret storage, never in the repo or logs. No access to personal data or Univita.
Upload a small batch to a private staging bucket only after authorized configuration. Verify SHA-256 from the actual downloaded bytes (not only ETag), object length, MIME, caching headers and video range response. Abort on mismatch. Use a dedicated test host if approved; do not use r2.dev in production.
Official: https://developers.cloudflare.com/r2/get-started/ ; https://developers.cloudflare.com/r2/pricing/ ; https://developers.cloudflare.com/r2/buckets/public-buckets/

## Phase 3 — preserve existing URLs and release safety
Prefer original /assets/img/, /assets/images/ and /assets/video/ URLs via narrowly scoped, verified routing if the zone and plan support it. An alternative is a dedicated media subdomain with tested permanent redirects for old URLs. Keep Pages as fallback during pilot; do not alter main site DNS/TLS, authentication, cookies, HTML routes or SEO canonicals. Verify URL paths, Japanese/English articles, srcset, OG previews, image attribution, sitemaps, lightbox, search and video range support. Use bounded cache TTL for mutable paths; never mark mutable filenames immutable by default. Validate on desktop/tablet/mobile. Preserve prior content during rollback.

## Phase 4 — production transition
Only remove GitHub copies after uploaded objects, original URL compatibility, source/build validators and rollback are proven. Move the asset contract to a verified manifest and test every consumer; preserve credits and provenance. Do not rewrite Git history or purge existing files blindly. Generated German audio requires its own separate later pilot covering catalogues, audio rights, paths, quota, seeking and recovery. No migration of personal data.

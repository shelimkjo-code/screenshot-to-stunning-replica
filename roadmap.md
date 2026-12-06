# Roadmap — AI Passport & Stamp Photo Studio

- [x] Correct joint-photo shoulder alignment for separate/together inputs, preserve both people, and derive joint-only preview/grid from fixed per-photo size (41 tests passed; browser geometry checked with a controlled mask)
- [ ] Joint full upload/save/download verification — blocked: test-account session permission declined; original high-resolution portraits unavailable, screenshot samples failed local matting

- [x] Reduce one-sided shoulder gaps automatically with bounded fitting (28 regression tests passed; saved portrait, PDF and PSD checked in the signed-in browser)

- [x] Shoulder-visible portrait framing and regression checks
- [x] Layered A4 Photoshop download and PDF/PSD WhatsApp selection (browser download and attachment verified; physical Android/WhatsApp delivery needs device testing)

- [x] Native Android file sharing for WhatsApp with APK plugins and regression tests (device verification requires installing the new APK)

- [x] Improve distant-face detection and consistent head framing
- [x] Remove detached background fragments while preserving portrait edges
- [x] Verify crop, cut-out and A4 output with regression tests and browser checks

- [x] Design system (blue/white, Bangla-first fonts)
- [x] Auth (email/password, Google, Lovable) + protected studio
- [x] Upload + batch processing queue (per-photo + total progress, retry failed)
- [x] Background removal: remove.bg (server) + built-in browser AI fallback
- [x] Face enhancement: Replicate CodeFormer (server) + natural local correction
- [x] Size presets, copies per photo (default 2)
- [x] A4 layout engine in mm (300 DPI) + tests
- [x] Live A4 preview (zoom, pages, stats)
- [x] Downloads: PDF, PNG, individual JPEGs, ZIP, print
- [x] Photo editor (rotate, crop/reposition, adjustments, before/after, reset, reprocess)
- [x] Processing history + delete files / auto-delete
- [x] Bangla (default) + English
- [ ] Blocked: remove.bg API key (secret REMOVE_BG_API_KEY) — user must provide
- [ ] Blocked: Replicate connection — user must connect their account
- [x] Off-white (#f2f4f8) instead of pure white background
- [x] WhatsApp number + send A4 PDF on WhatsApp
- [x] Joint photo from 2 separate photos
- [x] Auto APK build on GitHub sync + app icons/manifest

- [x] Face detection before background removal and smart portrait crop
- [x] Joint uploads: separate portraits or already together, fixed landscape size
- [x] Updated stamp dimensions and mixed-size A4 packing
- [x] Account-saved WhatsApp recipient across batches
- [x] Persistent sign-in and automatic studio entry
- [ ] Automatic WhatsApp delivery — blocked pending WhatsApp Business connection

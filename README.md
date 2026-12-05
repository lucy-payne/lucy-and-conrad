# Lucy and Conrad’s Wedding

Guest photo and video upload page for **12 December 2026**.

Published through GitHub Pages at **https://lucy-payne.github.io/lucy-and-conrad/**.

This repository contains only public HTML, CSS, JavaScript, and icons. It contains no Google credentials, uploaded media, guest names, or private wedding event links. No installation or build is required; GitHub Pages serves the main branch root. `.nojekyll` disables Jekyll processing.

The guest page calls a separately hosted upload service defined in `config.js`. That service keeps the organiser’s Google credentials encrypted, checks each upload’s event capability, and forwards photos and videos to a private Google Drive folder. It allows cross-origin requests only from the configured guest page’s origin and only for the guest API endpoints. Owner operations are protected separately.

## Before sharing

Use the owner setup page to connect Google Drive and enable uploads. Download the updated QR code or copy its **guest link**; this includes the event capability required to upload. Visiting the bare GitHub Pages URL shows the page but does not grant upload access. Do not commit an event capability to this public repository.

The owner setup remains at https://wedding-moments-lucy.toprhea32.chatgpt.site/admin. Only the organiser needs that address or ChatGPT sign-in. Guest photos are not stored on GitHub.

## Behaviour

- Select up to 100 photos and videos, up to 2 GB each.
- Add an optional name; uploads are private to the couple.
- Files upload sequentially in 8 MB chunks with progress and retries.
- Keep the page open until uploads finish. A retry in the same page checks the server-confirmed position; closing the tab requires reselecting unfinished files.
- The organiser’s Drive connection and available storage must be ready before guests can upload.

Paths are relative so the site works under `/lucy-and-conrad/`. Navigation preserves the event query parameter. To move the guest page again, update the upload backend’s `GUEST_PAGE_URL` and regenerate the QR from the owner setup page.

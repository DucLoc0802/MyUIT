# Panorama assets on GitHub Pages

This folder is a setup bundle for the owner of `UIT-iMap/uit-imap-data`.
The existing Marzipano viewer remains in MyUIT. GitHub Pages serves the
panorama images; an Express server is not required for read-only viewing.

## Apply to the data repository

1. Copy **only** `index.html` and the empty `.nojekyll` file from this folder
   to the root of `UIT-iMap/uit-imap-data`, on its `main` branch.
2. Preserve all existing JSON, model and `tiles/` paths. Do not copy the MyUIT
   application or this entire repository into the data repository.
3. Commit the two files, for example with the Vietnamese message:
   `chore: bật GitHub Pages cho dữ liệu panorama`.
4. In the data repository, open **Settings → Pages → Build and deployment**.
   Select **Deploy from a branch**, branch **main**, folder **/(root)**,
   then **Save**. This requires repository admin or maintainer permission.
5. Wait for the Pages workflow in **Actions** to succeed. Use **Visit site**
   in Pages settings to obtain the actual site URL.

These templates do not enable Pages automatically or change repository settings.
Keep the repository public to use GitHub Pages on GitHub Free.

## Verify the published data

With the default GitHub Pages domain, the expected URLs are:

```text
https://uit-imap.github.io/uit-imap-data/
https://uit-imap.github.io/uit-imap-data/tourScenes.json
https://uit-imap.github.io/uit-imap-data/tiles/0-cng-a/preview.jpg
https://uit-imap.github.io/uit-imap-data/tiles/0-cng-a/1/f/0/0.jpg
```

If GitHub displays a custom domain, use that published base URL instead.
Verify HTTP 200, JSON/image MIME types and cross-origin access from MyUIT
before enabling the panorama source. Opening an image directly is not enough
to verify WebGL/CORS compatibility. Test every scene and its resolution levels.
Preserve the exact folder names and letter casing.

## Connect MyUIT after Pages is working

Set this build environment variable in the MyUIT Vercel project, replacing
the base URL if necessary, then rebuild/redeploy MyUIT:

```dotenv
CAMPUS_GIS_TILE_BASE_URL=https://uit-imap.github.io/uit-imap-data/tiles
```

For a local PowerShell build in the MyUIT repository:

```powershell
$env:CAMPUS_GIS_TILE_BASE_URL='https://uit-imap.github.io/uit-imap-data/tiles'
npm.cmd run build
```

The existing build maps this value to Vite's tile base URL. Core GIS JSON
and the model remain in the self-contained MyUIT dataset. Do not replace
the entire API base URL with the Pages URL, copy all tiles into MyUIT's
deployment, or add them to the default PWA precache.

## Limits and verification status

The supplied local panorama folder was measured at 648.81 MiB, 27,083 files
and 53 scenes. GitHub Pages currently limits the published site to 1 GB,
with a soft bandwidth limit of 100 GB/month and a 10-minute deployment timeout.
Check the full published site size and the actual workflow result. This is
not an unlimited-service or permanent-availability guarantee.

This bundle has not been published to the data repository. Live GitHub Pages
URLs, all-scene browser playback and the MyUIT production deployment must
be verified after its owner completes setup.

References:

- [Configure a publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [Create a Pages site and disable Jekyll](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
- [Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

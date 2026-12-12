# Fieldnotes release review

The production app and extracted Vercel package both passed local verification. The package is ready for a protected preview. No hosted deployment was created.

## Findings and changes

| Area | Finding | Change |
| --- | --- | --- |
| Deployment | The old build depended on Vite asset imports and browser globals at startup. | Next.js App Router prerenders the chapter index. Browser state loads after hydration. The build prepares the matching PDF.js worker and a versioned service worker. |
| Data | Unexpected indices could break Saved or inflate progress. Clearing the memo restored its template on reload. | Validate and deduplicate saved values, preserve an empty draft, synchronize changes across tabs and support session-only changes if storage is blocked. |
| Reading | Opening Reading made eight separate IndexedDB key scans. PDF loads could outlive the screen. | Share one scan across the eight books and cancel pending loads on exit. Keep imported files and preview positions separate. |
| Keyboard and mobile | The PDF page field took focus on open and intercepted arrow keys. Sticky navigation could cover focused items. | Focus the reader title first, preserve input editing and browser shortcuts, and reserve scroll space for navigation. |
| Practice | The timer updated every 100 ms. The practice day could remain stale across midnight. | Update at visible second boundaries, calculate remaining time when pausing and refresh the date at midnight or when the tab returns. |
| Search | Searching a book or speaker returned a generic reading list. | Index individual books, authors, blogs and speakers, normalize apostrophes and scroll to the selected item. |
| Offline | One failed preview download could invalidate the entire install. | Cache the app separately from optional samples and support offline reloads with query parameters and deployment-versioned assets. |
| Personalisation | Real-world case studies can expose details in a public bundle. | Use anonymised live-market and multi-venue examples and load personal examples in memory only when selected. |
| Publishing | Personal PDFs should stay separate from the public repository. | Prepare public samples as individual page images at build time. Keep personal PDFs on the device or in the local edition. |

## Measured trade-offs before adding local example imports

| Local build measurement | Original Vite | Next.js deployment package |
| --- | ---: | ---: |
| Offline manifest entries | 37 | 49 |
| Offline manifest file sizes, uncompressed | 20.83 MB | 5.36 MB |
| Initial modern-browser JavaScript, gzip | 118.5 KB | 182.6 KB |
| Chapter index in initial HTML | No | Yes |

Sizes use decimal units. The offline reduction comes primarily from loading public samples on demand. The full local Next.js build still caches those samples when available. Initial JavaScript counts the gzip sizes of external startup scripts, excluding legacy polyfills, lazy PDF.js code and the service worker. These figures describe local files. Network transfer and rendering time on a deployed site remain unmeasured.

## Verification

- Clean install, TypeScript, Next.js production build and formatting checks passed. npm reported zero known dependency vulnerabilities at install time.
- The Chromium tests passed on both the workspace build and a clean extraction of the deployment archive with a simulated deployment ID. Coverage includes all six chapters, all three reference tools, state recovery, settings, search, timer rollover, narrow layouts, offline reload, PDF import and removal, and production headers.
- The personal edition includes one complete book and excerpts for seven titles. Browser tests cover offline PDF rendering, same-tab online reading and recovery from a failed download. Publishers control the availability of public PDFs. Two other publisher pages, Chelsea Green and Oxford Academic, returned HTTP 403 to automated header requests. Their links remain in place.
- The app uses Next.js with Webpack. Turbopack's CSS worker could not bind an internal port in the local sandbox.

## Remaining release checks

1. Check that a fresh visit shows only the shared examples. Configure access for preview and production URLs and test signed-out access. Cached offline content remains available on that device.
2. On a protected Vercel preview, confirm the service worker installs, then test offline navigation and an imported PDF. Test on a physical iPhone and Android device for keyboard, safe-area and storage behavior. Local tests used Chromium with desktop and narrow viewports.
3. Keep the same origin to preserve existing browser data. If changing domains, save a copy of the memo and keep original PDFs. A future profile export and import feature would make domain changes easier.

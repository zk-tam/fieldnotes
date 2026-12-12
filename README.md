# Fieldnotes · The CTO Handbook

Fieldnotes is a React 19 and Next.js 16 App Router application with TypeScript, Tailwind CSS 4, shadcn/ui and PDF.js. Next.js prerenders the chapter index. Hash links open the remaining screens in the browser. No database, environment variables or API keys are required.

## Deploy on Vercel

The handbook uses two anonymised engineering cases, short-duration live markets and multi-venue order execution. All exercise figures are illustrative. The app has no sign-in. Users can read the built-in content offline. Use [Deployment Protection](https://vercel.com/docs/deployment-protection) if access to a site should be restricted.

1. Use the source directory containing `package.json` and `vercel.json`. If using the source ZIP, extract it first. The old Vite `dist/` folder is obsolete.
2. Import the repository into [Vercel as Next.js](https://vercel.com/docs/frameworks/full-stack/nextjs) with this folder as the project root, Node.js 24.x and the default output directory. Clear any old Vite or `dist` overrides. The configured build command is `npm run build`. It prepares the PDF worker and public previews, runs Next.js with Webpack, then generates the offline manifest. Running only `next build` skips those preparation steps.
3. On the preview URL, check `/#chapter2`, search, saved progress, and a PDF import. Let the service worker activate, then reload offline. Review the public visibility of all domains before promoting.

The personal package includes one full book and excerpts for seven titles. Use it locally on a trusted device. The default Git and Vercel configuration excludes `public/books/` from uploads. Vercel builds fetch the public excerpts listed in the catalogue and serve their page images as static assets. If a preview cannot be prepared, the reader streams that PDF on demand. See [PREVIEWS.md](PREVIEWS.md) for the list of available files and how to include editions cleared for your audience. Files inside `public/` can be served directly to anyone who can reach the deployment.

## Develop and verify

Use Node.js 24.x and npm. Run these commands from the project root.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Production checks and local preview use the following commands.

```sh
npm run typecheck
npm run build
npx playwright install chromium --only-shell
npm test
npm start
```

The browser suite starts its own production server on 127.0.0.1 port 3411. Run the build again after editing the source or changing local previews. The production service worker is disabled in development. Use a separate browser profile or port for production testing to avoid mixing caches.

## Use the handbook

- Press Cmd/Ctrl K to find chapters, references, books, essays and speakers. Use Aa to enlarge reading text.
- Start in chapter 1 to design a 30-second market and replay an entry, a pause, settlement and a duplicated observation. Change direction and timing to compare payouts and refunds. The replay is a local teaching simulation using practice credits. Four chapters let you choose a design and examine its consequences before reading the recommendation.
- Open chapter 5 to compare per-viewer encoding, shared fan-out and publishing only the latest leaderboard state. Change the audience size, update rate and refresh interval to explore the cost of each approach.
- In Practice, rehearse a 30-second pitch and tick off the daily routine. The prompt and checklist follow the device's local calendar day.
- In Reading, use the first action under a book to open it without importing anything. Bundled PDFs, online readings and imported copies open in the same tab with page, zoom and keyboard controls. **Add my copy** is optional. Full editions, samples and personal copies keep separate page positions. **Remove copy** only clears your own imported file and its position. Online samples require a connection. If a download fails, use **Try again** inside the reader. Author and bookstore links lead to external sites.
- On touchscreens, swipe left or tap the right edge for the next page. Swipe right or tap the left edge to go back. Double-tap a detail to zoom in and double-tap again to fit the page width. Pinch to adjust the scale up to 3×. When zoomed in, drag to pan. The toolbar still turns pages at any scale.
- For offline use, load the production app over HTTPS or localhost and let the service worker finish installing. The app caches its own assets, the PDF reader and available built-in PDFs. External links require connectivity. In the original local folder, `START.html` still opens all eight selections without a server.
- Progress, preferences, bookmarks, practice and the memo use the existing `field` localStorage key. Imported files use the `fieldnotes-pdfs` IndexedDB database. Data stays in this browser on this origin. Changing domain starts a fresh profile. Keep separate backups of your memo and PDFs because browser storage can be cleared or evicted.

## Practise with your own examples

1. Choose **Aa → Download editable template**. Edit the JSON in a text editor. Keep the chapter IDs, array order and number of entries. Replace the two introductions, seven daily prompts, six chapter questions and bodies, and eight book exercises. In chapter bodies, start a line with `#` or `##` for a heading, `>` for a quotation or `-` for a bullet.
2. Keep this file outside the site, for example in a local `private/` folder. Both `private/` and `*.private.json` are ignored by Git and Vercel. Never place a private file in `public/` or import it into source code.
3. Choose **Aa → Load personal examples**. Search and practice now use the selected examples in this tab only. The app reads the text directly from the file and keeps it in memory. It works offline. Load files only on a site you trust.
4. Select **Personal ×** or reload to return to the shared edition. The memo, reading progress, and PDF copies have their own storage. Anything you paste into the memo stays there until edited or cleared.

## Source map

- `src/app/` defines the Next.js entry point, local Inter font and install metadata.
- `src/handbook.tsx`, `src/navigation.ts` and `src/profile.ts` handle the screens, hash routes and browser state.
- `src/rehearsal.tsx` contains the trade replay and design choices. These exercises only appear with the standard chapter text.
- `src/fanout.tsx` models delivery and encoding work for one shared public leaderboard.
- `src/content.ts` contains the chapters, exercises, resources, prompts and memo template. Preserve item order when editing because existing profiles store chapter and book indices.
- `src/library.tsx` contains book links, imports and the single-page PDF viewer. Keep the catalogue in `src/readings.ts` in book order.
- `src/reader-gestures.ts` handles touch gestures in the reading area. The viewer keeps the previous page visible until the next render finishes.
- `scripts/prepare-readings.mjs` prepares the original page layouts of public samples. See [build options](PREVIEWS.md#preparing-public-previews).
- `src/app/api/readings/[file]/route.ts` streams only the catalogue’s public samples and chapters. The route rejects unknown filenames and upstream redirects.
- `src/style.css` and `src/components/ui/` define typography, responsive layout and component styles.
- `scripts/` prepares worker assets. The generated files `public/sw.js` and `public/pdf.worker.min.mjs` are ignored. Font, shadcn and PDF.js notices are included in `public/`.
- `tests/handbook.spec.ts` covers navigation, profile recovery, cross-tab updates, timer behavior, PDF rendering, offline reloads and production headers.
- `tests/reader-mobile.spec.ts` exercises touch gestures in mobile Chromium, including zoom, scrolling and slow page responses.

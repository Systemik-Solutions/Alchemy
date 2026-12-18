# Alchemy kiosk

[Open the exhibit](https://systemik-solutions.github.io/Alchemy/) · [Edit the HTML content](https://github.com/Systemik-Solutions/Alchemy/tree/main/src/content) · [Check the latest deployment](https://github.com/Systemik-Solutions/Alchemy/actions/workflows/deploy-pages.yml)

The Vue kiosk follows the start screen and 11 exhibit sections in the 18 December Alchemy wireframe. Vite builds the Vue components, HTML content, CSS and JavaScript into `dist/`. The website reads the [Glycerine publication](https://iaw.ardc-hdcl-sia-iaw.cloud.edu.au/publications/image-sets/01m8z41ahsatde9nfsewasb9bz) directly.

## Live artwork and annotations

The start screen and navigation strip use the bundled panorama in `src/assets/alchemy-artwork.jpg`. The start screen can play its 42-second pan while the browser fetches the [live IIIF manifest](https://iaw-server.ardc-hdcl-sia-iaw.cloud.edu.au/api/publications/image-sets/01m8z41ahsatde9nfsewasb9bz/manifest), annotation collections and templates in the background.

Each section opens a Glycerine viewer on first visit. Switching sections or choosing **Back to start** keeps those viewers in memory, including their zoom and position. **Reset view** restores the original framing of the current section. Panning or zooming into new areas can request more image tiles. Refresh the browser to clear the viewers and pick up changes published in Glycerine.

The interactive sections require internet access on GitHub Pages and in the web preview. Neither includes a saved copy of the publication. If the service is unavailable, the exhibit offers a retry. If only a supporting image fails, the annotation text stays visible.

The image set is configured in `src/publication.js`. Update the panel mapping in `src/exhibition.js` if a new publication changes canvas IDs. Replace the bundled panorama separately if the overview artwork changes.

## Publish a content change

1. Open [the content folder](https://github.com/Systemik-Solutions/Alchemy/tree/main/src/content). Choose `intro.html` for the start screen or `01.html` through `11.html` for an exhibit section.
2. Click the pencil to edit. Keep the comment at the top, including the quotes around the title and panel label. Edit the HTML below it.
3. Commit to `main`, or merge a pull request into `main`. GitHub Actions rebuilds the exhibit on every push to this branch.
4. Check [Publish Alchemy to GitHub Pages](https://github.com/Systemik-Solutions/Alchemy/actions/workflows/deploy-pages.yml). When the deploy job succeeds, refresh [the public site](https://systemik-solutions.github.io/Alchemy/).

GitHub Pages uses GitHub Actions as its publishing source. Only the Vite output in `dist/` is deployed. To retry without editing a file, open the workflow and select **Run workflow** on `main`. The offline kiosk has a separate manual build.

## Preview and build

Use Node 22.12 or newer in the Node 22 line, or Node 24 or newer.

```sh
npm ci
npm run dev
npm run build
npm run preview
```

Host the contents of `dist/` on your staff preview server. Run `npm run kiosk` to open the app locally in Electron, or `npm run kiosk -- --preview` for a windowed preview. Press Ctrl+Alt+Q on Windows or Command+Option+Q on Mac to exit the kiosk.

## Edit the exhibit

Edit `src/content/intro.html` for the start screen and `src/content/01.html` through `11.html` for the numbered art sections. Each file has a title and optional panel label in an HTML comment at the top, followed by the HTML copy. The Vue layout and shared styles are in `src/App.vue` and `src/styles.css`. Interpretive drafts based on the annotations need curatorial review.

The opening screen displays the title and “Tap to explore”. Its introductory paragraph uses `class="visually-hidden"` so screen readers can read it. Remove that class to show the paragraph on screen. The artwork selection borders and initial image sizes are defined in `src/exhibition.js` using the dimensions of the Figma frames.

To enable the browser editor, connect the repository to Pages CMS. It reads `.pages.yml` to expose the start screen and each segment. When a CMS edit reaches `main`, the same publishing workflow updates the public site.

## Annotation popups

The kiosk uses Glycerine's own dialog and content. Adjust the card, typography and close button in `src/annotation-popup.css`. The selected outline and final framing are handled in `src/annotation-popup.js`. The zoom timing and path are in `src/annotation-zoom.js`. Dragging, pinching or scrolling on the artwork interrupts the zoom. The kiosk skips the animation when the device requests reduced motion. Two manuscript annotations use the display title “Working Notes” in the kiosk. Untitled entries fall back to “Archival material”.

To check the layout, open Panels 7–8 and tap the speech bubble. Scroll inside the card to read the transcript. Tap the X or outside the card, or press Escape, to return to the previous view. The portrait beside the bubble opens a text annotation for William Blake.

## Package for the kiosk

Run `npm run package:kiosk` to create a ZIP for the current platform in `release/`. The manual **Build kiosk update** workflow builds archives for Windows x64 and Apple Silicon. Download them from the completed run’s **Artifacts** section. Extract the entire ZIP before starting the app. Keep the Windows executable with the files next to it.

Only the separate Electron build runs `scripts/sync-iiif.mjs`. It needs internet access at build time to collect the publication in `dist/iiif/` for offline playback. It leaves the source tree unchanged. Run `npm run build` to switch `dist/` back to the live web version.

Artwork credit from the publication is © Wendy Whiteley/Copyright Agency. The work is in the collection of the Art Gallery of New South Wales.

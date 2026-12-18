# Alchemy kiosk

[Open the exhibit](https://systemik-solutions.github.io/Alchemy/) · [Edit the HTML content](https://github.com/Systemik-Solutions/Alchemy/tree/main/src/content) · [Check the latest deployment](https://github.com/Systemik-Solutions/Alchemy/actions/workflows/deploy-pages.yml)

The Vue kiosk follows the start screen and 11 exhibit sections in the 18 December Alchemy wireframe. Vite builds the Vue components, HTML content, CSS and JavaScript into `dist/`. The website reads the [Glycerine publication](https://iaw.ardc-hdcl-sia-iaw.cloud.edu.au/publications/image-sets/01m8z41ahsatde9nfsewasb9bz) directly.

## Add a picture section

1. [Create a file in src/content](https://github.com/Systemik-Solutions/Alchemy/new/main/src/content). Use the next number, starting with `12.html`, then `13.html` and so on.
2. Copy the [example file](examples/section.html) below. Change the title, paste your public Glycerine image-set link or an HTTPS IIIF Presentation 3 manifest URL, and write the HTML below the comment.
3. Commit to `main`. [GitHub Actions](https://github.com/Systemik-Solutions/Alchemy/actions/workflows/deploy-pages.yml) publishes the section automatically. Refresh the exhibit and choose **Tap to explore**. The new thumbnail appears to the left of the panorama, continuing the right-to-left sequence.

```html
<!--
title: "Alchemy in full"
manifest: "https://iaw.ardc-hdcl-sia-iaw.cloud.edu.au/publications/image-sets/01m8z41ahsatde9nfsewasb9bz"
-->
<p>Explore the complete painting from right to left.</p>
```

Write as many paragraphs as you need below the comment. Long descriptions scroll within the text panel. Visitors can swipe, use the mouse wheel or focus the panel and use the keyboard.

Each file adds one picture. It shows the first image by default. For a different picture, add one of the following lines inside the comment, above `-->`.

| Optional field | Effect |
| --- | --- |
| `page: 2` | Use the second image in the manifest. Counting starts at 1. |
| `canvas: "40990"` | Select by full canvas URL or its final ID. Use this in place of `page`. |
| `panels: "Panel 10"` | Display a label beside the section number. |
| `credit: "Artist and collection"` | Show a credit under the picture. Include the appropriate credit for a different work. |

For another view of the existing Alchemy publication, you can omit `manifest` and specify just `page` or `canvas`. Alchemy’s first image is the overview. Image order in the manifest differs from the exhibition numbering.

Use a public image manifest with a single painting image on the chosen canvas. The manifest and image servers must allow browser requests from GitHub Pages. A failed publication can be retried independently. The build checks the HTML header syntax, URL and section numbers. It leaves live requests to the browser.

If you use Pages CMS, choose **Exhibit segments → Add a picture section**. Enter the same fields in the form. A title-based filename also works and gets a section number after the numbered files.

## Live artwork and annotations

The start screen and navigation strip use the bundled panorama in `src/assets/alchemy-artwork.jpg`. The start screen can play its 42-second pan while the browser fetches the [live IIIF manifest](https://iaw-server.ardc-hdcl-sia-iaw.cloud.edu.au/api/publications/image-sets/01m8z41ahsatde9nfsewasb9bz/manifest), annotation collections and templates in the background.

Each section opens a Glycerine viewer on first visit. Switching sections or choosing **Back to start** keeps those viewers in memory, including their zoom and position. **Reset view** restores the original framing of the current section. Panning or zooming into new areas can request more image tiles. Refresh the browser to clear the viewers and pick up changes published in Glycerine.

The interactive sections require internet access on GitHub Pages and in the web preview. Neither includes a saved copy of the publication. If the service is unavailable, the exhibit offers a retry. If only a supporting image fails, the annotation text stays visible.

The default image set is configured in `src/publication.js`. The original panorama’s 11 touch areas and canvas IDs are in `src/sections.js`. New picture sections only need an HTML file. Replace the bundled panorama separately if the overview artwork changes.

## Publish a content change

1. Open [the content folder](https://github.com/Systemik-Solutions/Alchemy/tree/main/src/content). Choose `intro.html` for the start screen or the HTML file for the section you want to edit.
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

Edit `src/content/intro.html` for the start screen and the other files in `src/content/` for the picture sections. Each file has a title and optional panel label in an HTML comment at the top, followed by the HTML copy. The Vue layout and shared styles are in `src/App.vue` and `src/styles.css`. Interpretive drafts based on the annotations need curatorial review.

The opening screen displays the title and “Tap to explore”. Its introductory paragraph uses `class="visually-hidden"` so screen readers can read it. Remove that class to show the paragraph on screen. The artwork selection borders and initial image sizes are defined in `src/sections.js` using the dimensions of the Figma frames.

To enable the browser editor, connect the repository to Pages CMS. It reads `.pages.yml` to expose the start screen and each segment. When a CMS edit reaches `main`, the same publishing workflow updates the public site.

## Annotation popups

The kiosk uses Glycerine's own dialog and content. Adjust the card, typography and close button in `src/annotation-popup.css`. The selected outline and final framing are handled in `src/annotation-popup.js`. The zoom timing and path are in `src/annotation-zoom.js`. Dragging, pinching or scrolling on the artwork interrupts the zoom. The kiosk skips the animation when the device requests reduced motion. Two manuscript annotations use the display title “Working Notes” in the kiosk. Untitled entries fall back to “Archival material”.

To check the layout, open Panels 7–8 and tap the speech bubble. Scroll inside the card to read the transcript. Tap the X or outside the card, or press Escape, to return to the previous view. The portrait beside the bubble opens a text annotation for William Blake.

## Package for the kiosk

Run `npm run package:kiosk` to create a ZIP for the current platform in `release/`. The manual **Build kiosk update** workflow builds archives for Windows x64 and Apple Silicon. Download them from the completed run’s **Artifacts** section. Extract the entire ZIP before starting the app. Keep the Windows executable with the files next to it.

Only the separate Electron build runs `scripts/sync-iiif.mjs`. It needs internet access at build time to collect each distinct publication in `dist/iiif/` for offline playback. It leaves the source tree unchanged. Run `npm run build` to switch `dist/` back to the live web version.

Artwork credit from the publication is © Wendy Whiteley/Copyright Agency. The work is in the collection of the Art Gallery of New South Wales.

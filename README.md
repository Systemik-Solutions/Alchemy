# Alchemy kiosk

[Open the exhibit](https://systemik-solutions.github.io/Alchemy/) · [Edit the HTML content](https://github.com/Systemik-Solutions/Alchemy/tree/main/src/content) · [Check the latest deployment](https://github.com/Systemik-Solutions/Alchemy/actions/workflows/deploy-pages.yml)

The Vue kiosk follows the start screen and 11 exhibit sections in the 18 December Alchemy wireframe. Vite builds the Vue components, HTML content, CSS and JavaScript into `dist/`. The website reads the [Glycerine publication](https://iaw.ardc-hdcl-sia-iaw.cloud.edu.au/publications/image-sets/01m8z41ahsatde9nfsewasb9bz) directly.

## Add a picture section

### 1. Add the picture to the slide list

[Edit `src/content/slides.yml`](https://github.com/Systemik-Solutions/Alchemy/edit/main/src/content/slides.yml). Append a row under `slides`, keeping the same indentation as the other rows. Replace the example link with your public Glycerine image-set link or HTTPS IIIF Presentation 3 manifest URL. Commit to `main`.

```yaml
  - file: 12.html
    manifest: "https://example.org/manifest.json"
    page: 1
```

The 11 original slides share the Alchemy URL in `defaultManifest`. Omit `manifest` to reuse it. For instance, to show the complete Alchemy painting as slide 12, the entire new row can be `  - file: 12.html`. Alchemy’s first image is the overview.

- `page` counts from 1 in the manifest. The first image is used by default.
- To pick a canvas by its ID, replace `page` with a line such as `canvas: "40990"`. A full canvas URL also works.
- The slide’s number comes from its position in the list. Keep the original 11 rows in place and append new ones for the right-to-left sequence.

You can save the list first. A slide waits for its matching HTML file before appearing in the exhibit. The build log identifies pending files. HTML files outside the list do not create slides. The separate start screen uses `intro.html`.

### 2. Create the matching HTML file

[Create a file in src/content](https://github.com/Systemik-Solutions/Alchemy/new/main/src/content). Use the exact filename from the list, for example `12.html`. Copy the [HTML template](examples/section.html) and edit the title and text.

```html
<!--
title: "Alchemy in full"
-->
<p>Explore the complete painting from right to left.</p>
```

Optional fields in the HTML comment include `panels: "Panel 10"` for a label and `credit: "Artist and collection"` for the credit below the picture. Put the image link and image selection in `slides.yml` only. Write as many paragraphs as you need below the comment. Long descriptions scroll within the text panel.

Commit the HTML to `main`. [GitHub Actions](https://github.com/Systemik-Solutions/Alchemy/actions/workflows/deploy-pages.yml) publishes the slide automatically. Refresh the exhibit and choose **Tap to explore**. The new thumbnail appears to the left of the panorama.

In Pages CMS, save the new row under **Slide list** first. Then use **Exhibit segments → Create slide HTML** and enter the matching filename.

## Live artwork and annotations

The start screen and navigation strip use the bundled panorama in `src/assets/alchemy-artwork.jpg`. The start screen can play its 42-second pan while the browser fetches the [live IIIF manifest](https://iaw-server.ardc-hdcl-sia-iaw.cloud.edu.au/api/publications/image-sets/01m8z41ahsatde9nfsewasb9bz/manifest), annotation collections and templates in the background.

Each section opens a Glycerine viewer on first visit. Switching sections or choosing **Back to start** keeps those viewers in memory, including their zoom and position. **Reset view** restores the original framing of the current section. Panning or zooming into new areas can request more image tiles. Refresh the browser to clear the viewers and pick up changes published in Glycerine.

The interactive sections require internet access on GitHub Pages and in the web preview. Neither includes a saved copy of the publication. If the service is unavailable, the exhibit offers a retry. If only a supporting image fails, the annotation text stays visible.

All slide filenames, image sources and canvas IDs are configured in [slides.yml](src/content/slides.yml). Each selected canvas should contain one painting image. The manifest and image servers must allow requests from GitHub Pages. Replace the bundled panorama separately if the overview artwork changes.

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

To enable the browser editor, connect the repository to Pages CMS. It reads `.pages.yml` to expose the slide list, start screen and each segment. When a CMS edit reaches `main`, the same publishing workflow updates the public site.

## Annotation popups

The kiosk uses Glycerine's own dialog and content. Adjust the card, typography and close button in `src/annotation-popup.css`. The selected outline and final framing are handled in `src/annotation-popup.js`. The zoom timing and path are in `src/annotation-zoom.js`. Dragging, pinching or scrolling on the artwork interrupts the zoom. The kiosk skips the animation when the device requests reduced motion. Two manuscript annotations use the display title “Working Notes” in the kiosk. Untitled entries fall back to “Archival material”.

To check the layout, open Panels 7–8 and tap the speech bubble. Scroll inside the card to read the transcript. Tap the X or outside the card, or press Escape, to return to the previous view. The portrait beside the bubble opens a text annotation for William Blake.

## Package for the kiosk

Run `npm run package:kiosk` to create a ZIP for the current platform in `release/`. The manual **Build kiosk update** workflow builds archives for Windows x64 and Apple Silicon. Download them from the completed run’s **Artifacts** section. Extract the entire ZIP before starting the app. Keep the Windows executable with the files next to it.

Only the separate Electron build runs `scripts/sync-iiif.mjs`. It needs internet access at build time to collect each distinct publication in `dist/iiif/` for offline playback. It leaves the source tree unchanged. Run `npm run build` to switch `dist/` back to the live web version.

Artwork credit from the publication is © Wendy Whiteley/Copyright Agency. The work is in the collection of the Art Gallery of New South Wales.

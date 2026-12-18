<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { canvasFor } from './sections.js'
import { painting } from './manifest.js'
import { useAnnotationPopup } from './annotation-popup.js'

const props = defineProps({
  segment: { type: Object, required: true },
  manifest: { type: Object, required: true },
})

// The parent creates one instance per visited section. Keep the manifest
// reference stable because Glycerine reopens the image when it changes.
const canvas = canvasFor(props.segment, props.manifest)
const image = painting(canvas)
// The viewer normalizes annotation data in place. Sections may share a canvas.
const sectionManifest = canvas?.id && image?.id && (!image.type || image.type === 'Image') && {
  ...props.manifest,
  '@context': 'http://iiif.io/api/presentation/3/context.json',
  start: { id: canvas.id, type: 'Canvas' },
  items: [structuredClone(canvas)],
}
const viewerRoot = ref(null)
const glycerine = ref(null)
const { openPopup, closePopup, clearPopup } = useAnnotationPopup(glycerine, viewerRoot)
const status = ref('loading')
const attempt = ref(0)
let osd
let timeout

function showMissingImage({ target }) {
  if (!target.matches?.('.gv-annotation-content img')) return
  const message = document.createElement('p')
  message.textContent = 'Supporting image unavailable.'
  target.replaceWith(message)
}

function frameArtwork() {
  const viewport = osd.viewport
  // Preserve the white margin from each 1680px-high viewer frame.
  viewport.goHome(true)
  if (props.segment.artHeight) {
    viewport.zoomTo(viewport.getHomeZoom() * props.segment.artHeight / 1680, null, true)
  }
}

function startTimeout() {
  if (sectionManifest && status.value === 'loading') {
    timeout = setTimeout(() => { status.value = 'error' }, 30000)
  }
}

function onViewerReady(viewer) {
  osd = viewer
  function finish(state) {
    if (osd !== viewer || status.value !== 'loading') return
    clearTimeout(timeout)
    status.value = state
  }

  // Glycerine's canvas-loaded event precedes the first visible tile.
  viewer.addOnceHandler('open', frameArtwork)
  viewer.addOnceHandler('tile-drawn', () => finish('ready'))
  viewer.addOnceHandler('open-failed', () => finish('error'))
}

async function resetView() {
  // Finish closing any note before cancelling its return animation.
  await nextTick()
  clearPopup()
  frameArtwork()
}

function disposeViewer() {
  clearTimeout(timeout)
  clearPopup()
  glycerine.value?.getActiveImageViewer?.()?.annotorious?.destroy()
  osd?.destroy()
  osd = null
}

function retry() {
  disposeViewer()
  status.value = 'loading'
  attempt.value += 1
  startTimeout()
}

onMounted(startTimeout)
onBeforeUnmount(disposeViewer)
</script>

<template>
  <section class="image-panel" :aria-label="`Interactive artwork, ${segment.panels || segment.title}`">
    <div
      v-if="sectionManifest"
      ref="viewerRoot"
      class="viewer"
      :aria-busy="status === 'loading'"
      @error.capture="showMissingImage"
    >
      <GlycerineViewer
        ref="glycerine"
        :key="attempt"
        :manifest="sectionManifest"
        cross-origin-policy="Anonymous"
        :start-canvas="canvas.id"
        :default-info-panel="false"
        :default-annotation-set-filter="false"
        :show-full-screen-button="false"
        :show-index-button="false"
        :show-annotation-view-button="false"
        :show-about-pane-button="false"
        :show-setting-pane-button="false"
        :show-collection-pane-button="false"
        :show-play-controls="false"
        :show-manifest-url="false"
        :enable-drop-manifest="false"
        annotation-popup-position="topright"
        @osd-initialized="onViewerReady"
        @annotation-popup-opened="openPopup"
        @annotation-popup-closed="closePopup"
      />
      <div v-if="status !== 'ready'" class="viewer-message" role="status">
        <template v-if="status === 'loading'">Loading artwork…</template>
        <template v-else>
          <p>The artwork could not be loaded.</p>
          <button type="button" class="start-link" @click="retry">Try again</button>
        </template>
      </div>
    </div>
    <div v-else class="viewer-message" role="status">Artwork is unavailable for this section.</div>

    <div v-if="sectionManifest" class="viewer-footer">
      <p>Pinch to zoom. <span v-if="segment.credit" class="artwork-credit">{{ segment.credit }}</span></p>
      <button type="button" class="start-link" :disabled="status !== 'ready'" @click="resetView">Reset view</button>
    </div>
  </section>
</template>

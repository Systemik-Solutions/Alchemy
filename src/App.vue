<script setup>
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue'
import { loadPublication, prepareAnnotations } from './manifest.js'
import { useAnnotationPopup } from './annotation-popup.js'
import { exhibit, introduction } from './exhibition.js'

const selected = ref(null)
const introButton = ref(null)
const panelTitle = ref(null)
const navigation = ref(null)
const viewerRoot = ref(null)
const glycerine = ref(null)
const artwork = ref('')
const artworkLoaded = ref(false)
const manifest = shallowRef(null)
const loading = ref(false)
const loadError = ref(false)
const viewerLoaded = ref(false)
const imageError = ref(false)
const viewerVersion = ref(0)
const { openPopup, closePopup, dismissOutsidePopup } = useAnnotationPopup(glycerine, viewerRoot)

const strip = [...exhibit].reverse()
const stripColumns = strip.map((segment) => `${segment.width}fr`).join(' ')
const introTitle = introduction.title || 'Brett Whiteley’s Alchemy'
const titleParts = introTitle.match(/^(.*)\s+(\S+)$/)
const activeCanvas = computed(() => manifest.value?.items?.find((item) =>
  item.id.split('/').at(-1) === selected.value?.canvas,
))
const sectionManifest = computed(() => activeCanvas.value && {
  ...manifest.value,
  start: { id: activeCanvas.value.id, type: 'Canvas' },
  items: [activeCanvas.value],
})

watch([activeCanvas, viewerVersion], ([canvas], _, onCleanup) => {
  viewerLoaded.value = false
  imageError.value = false
  if (!canvas) return
  // A service may return valid info.json but fail to deliver any image tiles.
  const timeout = setTimeout(() => {
    if (!viewerLoaded.value) imageError.value = true
  }, 30000)
  onCleanup(() => clearTimeout(timeout))
})

async function loadManifest() {
  loading.value = true
  loadError.value = false
  if (!artwork.value) artworkLoaded.value = false

  try {
    const data = await loadPublication()
    // Start the panorama download while the annotation metadata loads.
    const overview = data.items.find(canvas => canvas.id.endsWith('/40996'))
    artwork.value = overview?.items?.[0]?.items?.[0]?.body?.id ?? ''
    await prepareAnnotations(data)
    manifest.value = data
  } catch (error) {
    loadError.value = true
    console.warn('Could not load the Alchemy manifest.', error)
  } finally {
    loading.value = false
  }
}

async function selectSegment(segment, focusTitle = false) {
  if (selected.value?.id === segment.id) return
  selected.value = segment
  if (focusTitle) {
    await nextTick()
    navigation.value?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    panelTitle.value?.focus()
  }
}

async function returnToStart() {
  selected.value = null
  await nextTick()
  introButton.value?.focus()
}

function resetView() {
  viewerVersion.value += 1
}

function showMissingImage({ target }) {
  if (!target.matches?.('.gv-annotation-content img')) return
  const message = document.createElement('p')
  message.textContent = 'Supporting image unavailable.'
  target.replaceWith(message)
}

function sizeArtwork(viewer) {
  // The viewer emits canvas-loaded before requesting the first tile.
  const element = viewer.element
  viewer.addOnceHandler('tile-drawn', () => {
    if (viewerRoot.value?.contains(element)) viewerLoaded.value = true
  })
  viewer.addOnceHandler('open-failed', () => {
    if (viewerRoot.value?.contains(element)) imageError.value = true
  })
  // Preserve the white margin from each 1680px-high viewer frame.
  const fraction = selected.value.artHeight / 1680
  viewer.addOnceHandler('open', () => {
    const viewport = viewer.viewport
    viewport.zoomTo(viewport.getHomeZoom() * fraction, null, true)
  })
}

onMounted(loadManifest)
</script>

<template>
  <Transition name="screen">
    <main v-if="!selected" key="start" class="start-screen">
      <div class="start-artwork">
        <img
          v-if="artwork"
          :src="artwork"
          alt="Detail of Alchemy by Brett Whiteley"
          fetchpriority="high"
          :class="{ ready: artworkLoaded }"
          @load="artworkLoaded = true"
          @error="artwork = ''"
        />
        <div v-if="!artwork || !artworkLoaded" class="viewer-message" role="status">
          <template v-if="loading || artwork">Loading artwork…</template>
          <button v-else type="button" class="start-link" @click="loadManifest">Retry artwork</button>
        </div>
      </div>
      <div class="start-content">
        <div>
          <h1 v-if="titleParts">{{ titleParts[1] }}<br />{{ titleParts[2] }}</h1>
          <h1 v-else>{{ introTitle }}</h1>
          <div class="start-description" v-html="introduction.html"></div>
        </div>
        <button ref="introButton" class="start-button" @click="selectSegment(exhibit[0], true)">
          Tap to explore
        </button>
      </div>
    </main>

    <main v-else key="exhibit" class="exhibition" @click.capture="dismissOutsidePopup">
      <nav ref="navigation" class="artwork-navigation" aria-label="Alchemy artwork sections">
        <div class="artwork-strip" :style="{ gridTemplateColumns: stripColumns }">
          <img v-if="artwork" :src="artwork" alt="" @error="artwork = ''" />
          <button
            v-for="segment in strip"
            :key="segment.id"
            type="button"
            class="artwork-segment"
            :aria-label="`${segment.panels}, ${segment.title}`"
            :aria-current="selected.id === segment.id ? 'true' : undefined"
            @click="selectSegment(segment)"
          />
          <span aria-hidden="true" class="artwork-selection" :style="selected.outline"></span>
        </div>
      </nav>

      <div class="exhibition-toolbar">
        <button type="button" class="start-link" @click="returnToStart">Back to start</button>
      </div>

      <div class="exhibition-panel">
        <div class="interpretation" aria-live="polite">
          <div class="section-index">
            <span>{{ selected.id }}</span>
            <span aria-hidden="true">|</span>
            <span>{{ selected.panels }}</span>
          </div>
          <h1 ref="panelTitle" tabindex="-1">{{ selected.title }}</h1>
          <div :key="selected.id" class="interpretation-scroll">
            <div class="interpretation-text" v-html="selected.html"></div>
          </div>
          <ul class="annotation-legend" aria-label="How to explore the artwork">
            <li>Tap <span class="inspirations">red</span> outlines for Brett’s artistic inspirations&nbsp;→</li>
            <li>Tap <span class="archival">green</span> outlines for his notes and quotes&nbsp;→</li>
          </ul>
        </div>

        <section class="image-panel" :aria-label="`Interactive artwork, ${selected.panels}`">
          <div
            v-if="activeCanvas && !imageError"
            ref="viewerRoot"
            class="viewer"
            :aria-busy="!viewerLoaded"
            @error.capture="showMissingImage"
          >
            <GlycerineViewer
              ref="glycerine"
              :key="`${activeCanvas.id}-${viewerVersion}`"
              :manifest="sectionManifest"
              cross-origin-policy="Anonymous"
              :start-canvas="activeCanvas.id"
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
              @osd-initialized="sizeArtwork"
              @annotation-popup-opened="openPopup"
              @annotation-popup-closed="closePopup"
            />
            <div v-if="!viewerLoaded" class="viewer-message" role="status">Loading artwork…</div>
          </div>
          <div v-else class="viewer-message" role="status">
            <template v-if="loading">Loading artwork…</template>
            <template v-else-if="loadError || imageError">
              <p>The artwork could not be loaded.</p>
              <button type="button" class="start-link" @click="imageError ? resetView() : loadManifest()">Try again</button>
            </template>
            <template v-else>Artwork is unavailable for this section.</template>
          </div>

          <!-- Reserve the footer before OpenSeadragon measures the canvas. -->
          <div class="viewer-footer" v-if="activeCanvas">
            <p>Pinch to zoom. <span class="artwork-credit">© Wendy Whiteley/Copyright Agency</span></p>
            <button type="button" class="start-link" :disabled="!viewerLoaded" @click="resetView">Reset view</button>
          </div>
        </section>
      </div>
    </main>
  </Transition>
</template>

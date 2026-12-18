<script setup>
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue'
import { TemplateManager } from 'glycerine-viewer'
import artwork from './assets/alchemy-artwork.jpg'
import { useAnnotationPopup } from './annotation-popup.js'
import { exhibit, introduction } from './exhibition.js'

const selected = ref(null)
const introButton = ref(null)
const panelTitle = ref(null)
const navigation = ref(null)
const viewerRoot = ref(null)
const glycerine = ref(null)
const manifest = shallowRef(null)
const loading = ref(false)
const loadError = ref(false)
const viewerLoaded = ref(false)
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

watch(() => selected.value?.id, () => { viewerLoaded.value = false })

async function loadManifest() {
  const url = new URL('./iiif/manifest.json', document.baseURI)
  loading.value = true
  loadError.value = false

  try {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`IIIF request returned ${response.status}`)
    const data = JSON.parse(await response.text(), (_key, value) => {
      if (typeof value !== 'string') return value
      return value.replace(/\.\/(?:images|templates)\/[^\s"'<>]+/g, (asset) => new URL(asset, url).href)
    })
    if (!Array.isArray(data.items)) throw new Error('Missing IIIF canvases')
    const templates = new Set(data.items.flatMap((canvas) =>
      (canvas.annotations ?? []).flatMap((page) =>
        (page.items ?? []).map((annotation) => annotation.generator).filter(Boolean),
      ),
    ))
    await Promise.all([...templates].map(async (url) => {
      if (TemplateManager.hasTemplate(url)) return
      const template = await fetch(url)
      if (!template.ok) throw new Error(`IIIF annotation template returned ${template.status}`)
      TemplateManager.addTemplate({ ...await template.json(), id: url })
    }))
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
  viewerLoaded.value = false
  viewerVersion.value += 1
}

function sizeArtwork(viewer) {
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
        <img :src="artwork" alt="Detail of Alchemy by Brett Whiteley" fetchpriority="high" />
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
          <img :src="artwork" alt="" />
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
          <div v-if="activeCanvas" ref="viewerRoot" class="viewer" :aria-busy="!viewerLoaded">
            <GlycerineViewer
              ref="glycerine"
              :key="`${activeCanvas.id}-${viewerVersion}`"
              :manifest="sectionManifest"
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
              @canvas-loaded="viewerLoaded = true"
              @annotation-popup-opened="openPopup"
              @annotation-popup-closed="closePopup"
            />
          </div>
          <div v-else class="viewer-message" role="status">
            <template v-if="loading">Loading artwork…</template>
            <template v-else-if="loadError">
              <p>The artwork could not be loaded.</p>
              <button type="button" class="start-link" @click="loadManifest">Try again</button>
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

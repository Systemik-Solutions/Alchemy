<script setup>
import { nextTick, onMounted, ref, shallowReactive, shallowRef } from 'vue'
import { loadPublication, prepareAnnotations } from './manifest.js'
import artwork from './assets/alchemy-artwork.jpg'
import ArtworkViewer from './ArtworkViewer.vue'
import { dismissOutsidePopup } from './annotation-popup.js'
import { exhibit, introduction } from './exhibition.js'

const atStart = ref(true)
const selected = shallowRef(null)
const visited = shallowReactive(new Set())
const introButton = ref(null)
const panelTitle = ref(null)
const navigation = ref(null)
const manifest = shallowRef(null)
const loading = ref(false)
const loadError = ref(false)
const strip = [...exhibit].reverse()
const stripColumns = strip.map((segment) => `${segment.width}fr`).join(' ')
const introTitle = introduction.title || 'Brett Whiteley’s Alchemy'
const titleParts = introTitle.match(/^(.*)\s+(\S+)$/)

async function loadManifest() {
  loading.value = true
  loadError.value = false

  try {
    const data = await loadPublication()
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
  if (!atStart.value && selected.value === segment) return
  atStart.value = false
  visited.add(segment)
  selected.value = segment
  if (focusTitle) {
    await nextTick()
    navigation.value?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    panelTitle.value?.focus()
  }
}

async function returnToStart() {
  atStart.value = true
  await nextTick()
  introButton.value?.focus()
}

onMounted(loadManifest)
</script>

<template>
  <Transition name="screen">
    <main v-if="atStart" class="start-screen">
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
  </Transition>

  <main v-if="selected" class="exhibition" :inert="atStart" @click.capture="dismissOutsidePopup">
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

      <template v-if="manifest">
        <ArtworkViewer
          v-for="segment in visited"
          :key="segment.canvas"
          :segment="segment"
          :manifest="manifest"
          :inert="segment !== selected"
        />
      </template>
      <div v-else class="viewer-message" role="status">
        <template v-if="loading">Loading artwork…</template>
        <template v-else-if="loadError">
          <p>The artwork could not be loaded.</p>
          <button type="button" class="start-link" @click="loadManifest">Try again</button>
        </template>
      </div>
    </div>
  </main>
</template>

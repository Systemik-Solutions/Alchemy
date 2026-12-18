<script setup>
import { nextTick, onMounted, ref, shallowReactive, shallowRef } from 'vue'
import { publicationFor, thumbnailFor } from './manifest.js'
import artwork from './assets/alchemy-artwork.jpg'
import ArtworkViewer from './ArtworkViewer.vue'
import { dismissOutsidePopup } from './annotation-popup.js'
import { exhibit, introduction } from './exhibition.js'
import { canvasFor, stripColumns } from './sections.js'

const atStart = ref(true)
const selected = shallowRef(null)
const visited = shallowReactive(new Set())
const introButton = ref(null)
const panelTitle = ref(null)
const navigation = ref(null)
const sections = exhibit.map(section => ({
  ...section,
  publication: publicationFor(section),
  get thumbnail() { return thumbnailFor(this) },
  get showLegend() { return this.alchemy && canvasFor(this, this.publication.data)?.annotations?.length },
}))
const strip = sections.filter(section => section.outline).reverse()
const additions = sections.filter(section => !section.outline).reverse()
const introTitle = introduction.title || 'Brett Whiteley’s Alchemy'
const titleParts = introTitle.match(/^(.*)\s+(\S+)$/)

async function selectSegment(segment, focusTitle = false) {
  if (!atStart.value && selected.value === segment) return
  // Fetch other publications for their thumbnails only when entering the exhibit.
  if (atStart.value) {
    for (const { publication } of sections) {
      if (publication.status === 'idle') publication.load()
    }
  }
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

onMounted(() => sections[0].publication.load())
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
        <button ref="introButton" class="start-button" @click="selectSegment(sections[0], true)">
          Tap to explore
        </button>
      </div>
    </main>
  </Transition>

  <main v-if="selected" class="exhibition" :inert="atStart" @click.capture="dismissOutsidePopup">
    <nav ref="navigation" class="artwork-navigation" aria-label="Alchemy artwork sections">
      <button
        v-for="segment in additions"
        :key="segment.id"
        type="button"
        class="artwork-segment extra-picture"
        :aria-label="[segment.panels, segment.title].filter(Boolean).join(', ')"
        :title="segment.title"
        :aria-current="selected.id === segment.id ? 'true' : undefined"
        @click="selectSegment(segment)"
      >
        <span>{{ segment.title }}</span>
        <img
          v-if="segment.thumbnail"
          :src="segment.thumbnail"
          alt=""
          @error="$event.target.hidden = true"
        />
      </button>
      <div class="artwork-strip" :style="{ gridTemplateColumns: stripColumns }">
        <img :src="artwork" alt="" />
        <button
          v-for="segment in strip"
          :key="segment.id"
          :style="{ gridColumn: segment.column, gridRow: 1 }"
          type="button"
          class="artwork-segment"
          :aria-label="`${segment.panels}, ${segment.title}`"
          :aria-current="selected.id === segment.id ? 'true' : undefined"
          @click="selectSegment(segment)"
        />
        <span v-if="selected.outline" aria-hidden="true" class="artwork-selection" :style="selected.outline"></span>
      </div>
    </nav>

    <div class="exhibition-toolbar">
      <button type="button" class="start-link" @click="returnToStart">Back to start</button>
    </div>

    <div class="exhibition-panel">
      <div class="interpretation" aria-live="polite">
        <div class="section-index">
          <span>{{ selected.id }}</span>
          <template v-if="selected.panels">
            <span aria-hidden="true">|</span>
            <span>{{ selected.panels }}</span>
          </template>
        </div>
        <h1 id="section-title" ref="panelTitle" tabindex="-1">{{ selected.title }}</h1>
        <div
          :key="selected.id"
          class="interpretation-scroll"
          role="region"
          aria-labelledby="section-title"
          tabindex="0"
        >
          <div class="interpretation-text" v-html="selected.html"></div>
        </div>
        <ul v-if="selected.showLegend" class="annotation-legend" aria-label="How to explore the artwork">
          <li>Tap <span class="inspirations">red</span> outlines for Brett’s artistic inspirations&nbsp;→</li>
          <li>Tap <span class="archival">green</span> outlines for his notes and quotes&nbsp;→</li>
        </ul>
      </div>

      <template v-for="segment in visited" :key="segment.id">
        <ArtworkViewer
          v-if="segment.publication.data"
          :segment="segment"
          :manifest="segment.publication.data"
          :inert="segment !== selected"
        />
      </template>
      <div v-if="!selected.publication.data" class="viewer-message" role="status">
        <template v-if="selected.publication.status !== 'error'">Loading artwork…</template>
        <template v-else>
          <p>The artwork could not be loaded.</p>
          <button type="button" class="start-link" @click="selected.publication.load()">Try again</button>
        </template>
      </div>
    </div>
  </main>
</template>

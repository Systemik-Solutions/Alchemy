import { nextTick, onBeforeUnmount, watch } from 'vue'
import { annotationBounds } from './annotation-bounds.js'
import { zoomToDetail } from './annotation-zoom.js'
import './annotation-popup.css'

// These two manuscripts have a punctuation-only title and no title respectively.
// Keep the published IIIF data intact and label only the displayed popup.
function popupTitle(note) {
  if (/\/annotations\/(24343|24319)$/.test(note.id)) return 'Working Notes'
  if (!note.title?.en?.trim()) return 'Archival material'
}

function selectionRegion(viewer, bounds, dialog) {
  const image = viewer.world.getItemAt(0)
  if (!image || !bounds) return
  const { x: width, y: height } = viewer.viewport.getContainerSize()
  const stacked = dialog.offsetWidth > width * 0.7
  const freeWidth = stacked ? width : dialog.offsetLeft
  const freeHeight = stacked ? dialog.offsetTop : height
  if (freeWidth <= 0 || freeHeight <= 0) return

  // Centre the shape in the space beside the card (above it on narrow screens).
  const scale = Math.min(
    freeWidth * 0.8 / bounds.width,
    freeHeight * 0.74 / bounds.height,
    width * viewer.viewport.getMaxZoom() / image.getContentSize().x,
  )
  return image.imageToViewportRectangle(
    bounds.x + bounds.width / 2 - freeWidth / (2 * scale),
    bounds.y + bounds.height / 2 - freeHeight / (2 * scale),
    width / scale,
    height / scale,
  )
}

export function dismissOutsidePopup(event) {
  const dialog = event.currentTarget.querySelector('.image-panel:not([inert]) .p-dialog[role="dialog"]')
  if (dialog && !dialog.contains(event.target)) {
    dialog.querySelector('.p-dialog-header-close')?.click()
  }
}

export function useAnnotationPopup(glycerine, root) {
  let active
  let zoom
  const popup = () => root.value?.querySelector('.p-dialog[role="dialog"]')

  function clearPopup() {
    zoom?.stop()
    zoom = null
    active?.disconnect()
    active = null
  }

  function closePopup() {
    if (!active) return
    const { view, previous, focus } = active
    clearPopup()
    view.refreshAnnotationStyle?.()
    zoom = zoomToDetail(view.osdViewer, previous, focus, { returning: true })
  }

  async function openPopup(id) {
    const view = glycerine.value?.getActiveImageViewer?.()
    const note = view?.selectedAnnotation
    if (!note || note.id !== id) return
    const title = popupTitle(note)
    if (title) view.selectedAnnotation = { ...note, title: { ...note.title, en: title } }

    await nextTick()
    const dialog = popup()
    if (!dialog || !view.showPopup || view.selectedAnnotation?.id !== id) return
    if (view !== glycerine.value?.getActiveImageViewer?.()) return
    const bounds = annotationBounds(note.data.target)
    const viewer = view.osdViewer
    const focus = bounds && viewer.world.getItemAt(0)?.imageToViewportCoordinates(
      bounds.x + bounds.width / 2, bounds.y + bounds.height / 2,
    )
    const previous = active?.previous ?? zoom?.returningTo ?? viewer.viewport.getBounds(true)
    clearPopup()
    const baseStyle = view.buildAnnotationStyle?.()
    let lastRegion
    function frameSelection() {
      // A loaded illustration can change card height without affecting the framing.
      const region = selectionRegion(viewer, bounds, dialog)
      if (region && region.equals(lastRegion)) return
      lastRegion = region
      // Annotorious paints the outlines on a canvas, independently of dialog CSS.
      if (baseStyle) {
        const strokeWidth = Math.max(4, root.value.clientWidth * 15 / 2686)
        view.annotorious.setStyle((shape) => shape.id === id
          ? { ...baseStyle(shape), stroke: '#ffee53', strokeWidth }
          : baseStyle(shape))
      }
      if (region) {
        zoom?.stop()
        zoom = zoomToDetail(viewer, region, focus)
      }
    }

    // OpenSeadragon updates its viewport on the frame after a container resize.
    let pendingFrame
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(pendingFrame)
      pendingFrame = requestAnimationFrame(frameSelection)
    })
    function disconnect() {
      observer.disconnect()
      cancelAnimationFrame(pendingFrame)
    }
    active = { view, previous, focus, disconnect }
    observer.observe(root.value)
    observer.observe(dialog)
  }

  watch(glycerine, clearPopup)
  onBeforeUnmount(clearPopup)
  return { openPopup, closePopup, clearPopup }
}

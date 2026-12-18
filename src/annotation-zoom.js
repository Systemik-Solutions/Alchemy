// Drive the viewer itself so the image and annotation layer share each frame.
export function zoomToDetail(viewer, target, focus, { returning = false } = {}) {
  const { viewport } = viewer
  if (!focus || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    viewport.fitBounds(target, true)
    return
  }

  const fromZoom = viewport.getZoom(true)
  const toZoom = 1 / Math.max(target.width, target.height * viewport.getAspectRatio())
  const ratio = toZoom / fromZoom
  const duration = Math.min(1050, 550 + 140 * Math.abs(Math.log2(ratio))) * (returning ? 0.75 : 1)

  // Move the detail along a straight path on screen. Interpolating the camera
  // centre in image coordinates would sweep past the detail as it grows.
  const from = viewport.getCenter(true).minus(focus).times(fromZoom)
  const to = target.getCenter().minus(focus).times(toZoom)
  const travel = to.minus(from)
  const gestures = ['canvas-drag', 'canvas-pinch', 'canvas-scroll']
  // A second selection during the return should still lead back to the
  // original view. A manual gesture ends that return immediately.
  const motion = { stop, returningTo: returning ? target : null }
  let elapsed = 0
  let lastTime = performance.now()
  let frame

  function stop() {
    if (frame == null) return
    cancelAnimationFrame(frame)
    frame = null
    motion.returningTo = null
    for (const event of gestures) viewer.removeHandler(event, stop)
  }

  function step(time) {
    // After a slow frame, resume smoothly instead of jumping to catch up.
    elapsed += Math.min(1000 / 30, Math.max(0, time - lastTime))
    lastTime = time
    const t = Math.min(1, elapsed / duration)
    const progress = t * t * (3 - 2 * t)
    const zoom = fromZoom * ratio ** progress
    const center = focus.plus(from.plus(travel.times(progress)).divide(zoom))
    viewport.zoomTo(zoom, null, true)
    viewport.panTo(center, true)
    if (t < 1) frame = requestAnimationFrame(step)
    else stop()
  }

  for (const event of gestures) viewer.addHandler(event, stop)
  frame = requestAnimationFrame(step)
  return motion
}

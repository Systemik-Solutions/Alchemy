const svgNamespace = 'http://www.w3.org/2000/svg'
const shapeAttributes = {
  circle: ['cx', 'cy', 'r'],
  ellipse: ['cx', 'cy', 'rx', 'ry'],
  path: ['d'],
  polygon: ['points'],
  polyline: ['points'],
  rect: ['x', 'y', 'width', 'height'],
}

export function annotationBounds(target) {
  const selector = target?.selector
  if (selector?.type === 'FragmentSelector') {
    const [x, y, width, height] = selector.value.replace(/^xywh=(pixel:)?/, '').split(',').map(Number)
    return [x, y, width, height].every(Number.isFinite) ? { x, y, width, height } : null
  }
  if (selector?.type !== 'SvgSelector') return null

  const parsed = new DOMParser().parseFromString(selector.value, 'image/svg+xml')
  const svg = document.createElementNS(svgNamespace, 'svg')
  svg.style.cssText = 'position:fixed;width:0;height:0;visibility:hidden;pointer-events:none'
  for (const shape of parsed.documentElement.children) {
    const attributes = shapeAttributes[shape.localName]
    if (!Array.isArray(attributes)) continue
    const node = document.createElementNS(svgNamespace, shape.localName)
    for (const name of attributes) {
      if (shape.hasAttribute(name)) node.setAttribute(name, shape.getAttribute(name))
    }
    svg.append(node)
  }
  document.body.append(svg)
  try {
    const bounds = svg.getBBox()
    return bounds.width > 0 && bounds.height > 0 ? bounds : null
  } finally {
    svg.remove()
  }
}

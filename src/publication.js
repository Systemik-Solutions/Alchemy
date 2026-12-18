// Glycerine uses persistent w3id identifiers. Request the publication and
// image services directly over HTTPS while retaining the IDs used by IIIF.
export const api = 'https://iaw-server.ardc-hdcl-sia-iaw.cloud.edu.au/api/publications'
export const manifestUrl = `${api}/image-sets/01m8z41ahsatde9nfsewasb9bz/manifest`
const imageHost = 'iaw-image-server.ardc-hdcl-sia-iaw.cloud.edu.au'
const publicSite = 'https://iaw.ardc-hdcl-sia-iaw.cloud.edu.au/publications'
const persistent = 'https://w3id.org/iaw/data/publications'

export function glycerineId(value, type) {
  if (typeof value !== 'string') return
  for (const base of [api, persistent, publicSite]) {
    const prefix = `${base}/${type}/`
    if (!value.startsWith(prefix)) continue
    const id = value.slice(prefix.length).replace(/\/$/, '')
    if (/^[a-zA-Z0-9_-]+$/.test(id)) return id
  }
}

// Accept the link copied from the public image set as well as its IIIF URL.
export function publicationUrl(value) {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('Use a public HTTPS manifest URL')
  }
  const id = glycerineId(`${url.origin}${url.pathname}`.replace(/\/manifest\/?$/, ''), 'image-sets')
  return id ? `${api}/image-sets/${id}/manifest` : url.href
}

export function resolveImageUrl(value) {
  return value
    .replace('https://w3id.org/iaw/images/', `https://${imageHost}/images/`)
    .replace(`http://${imageHost}/`, `https://${imageHost}/`)
}

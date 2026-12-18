// Glycerine uses persistent w3id identifiers. Request the publication and
// image services directly over HTTPS while retaining the IDs used by IIIF.
export const api = 'https://iaw-server.ardc-hdcl-sia-iaw.cloud.edu.au/api/publications'
export const manifestUrl = `${api}/image-sets/01m8z41ahsatde9nfsewasb9bz/manifest`
const imageHost = 'iaw-image-server.ardc-hdcl-sia-iaw.cloud.edu.au'

export function resolveImageUrl(value) {
  return value
    .replace('https://w3id.org/iaw/images/', `https://${imageHost}/images/`)
    .replace(`http://${imageHost}/`, `https://${imageHost}/`)
}

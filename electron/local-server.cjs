const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const { pipeline } = require('node:stream')

const contentTypes = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
  // Glycerine's bundled Pixi renderer compiles its own shader functions at runtime.
  "script-src 'self' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
].join('; ')

async function startLocalServer(webRoot) {
  const root = path.resolve(webRoot)
  await fs.promises.access(path.join(root, 'index.html'))

  const server = http.createServer(async (request, response) => {
    const reply = (status, message) => {
      response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' })
      response.end(message)
    }

    try {
      if (request.headers.host !== `127.0.0.1:${server.address().port}`) return reply(403, 'Invalid host')
      if (request.method !== 'GET' && request.method !== 'HEAD') return reply(405, 'Method not allowed')

      const pathname = decodeURIComponent(request.url.split('?')[0])
      if (!pathname.startsWith('/') || /[\\\0]/.test(pathname)) return reply(404, 'Not found')
      if (pathname.split('/').some((part) => part.startsWith('.'))) return reply(404, 'Not found')
      const filename = path.resolve(root, pathname.slice(1) || 'index.html')
      if (!filename.startsWith(root + path.sep)) return reply(404, 'Not found')

      const stat = await fs.promises.stat(filename)
      if (!stat.isFile()) return reply(404, 'Not found')
      response.writeHead(200, {
        'Content-Type': contentTypes[path.extname(filename).toLowerCase()] || 'application/octet-stream',
        'Content-Length': stat.size,
        'Content-Security-Policy': contentSecurityPolicy,
        'X-Content-Type-Options': 'nosniff',
      })
      if (request.method === 'HEAD') return response.end()
      pipeline(fs.createReadStream(filename), response, () => {})
    } catch (error) {
      if (response.headersSent) return response.destroy()
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR' || error instanceof URIError) {
        return reply(404, 'Not found')
      }
      reply(500, 'Unable to load local content')
    }
  })

  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  return { server, origin: `http://127.0.0.1:${server.address().port}` }
}

module.exports = { startLocalServer }

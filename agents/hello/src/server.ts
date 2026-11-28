import { createServer } from 'node:http'
import type { IncomingMessage } from 'node:http'
import { Readable } from 'node:stream'
import { handleRequest } from './handler.ts'
import { log } from './log.ts'

// The Cloud Run service: turns Node's request into a web Request.

function toRequest(req: IncomingMessage) {
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
  return new Request(`http://localhost${req.url ?? '/'}`, {
    method: req.method,
    ...(hasBody
      ? { body: Readable.toWeb(req) as ReadableStream, duplex: 'half' }
      : {}),
  })
}

const port = Number(process.env.PORT) || 8080
const server = createServer(async (req, res) => {
  try {
    const response = await handleRequest(toRequest(req))
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(await response.text())
  } catch (error) {
    log({ severity: 'ERROR', message: String(error) })
    if (!res.headersSent) res.writeHead(500)
    res.end()
  }
})
server.listen(port, () => log({ message: 'listening', port }))

// Cloud Run sends SIGTERM before stopping the container.
process.on('SIGTERM', () => server.close(() => process.exit(0)))

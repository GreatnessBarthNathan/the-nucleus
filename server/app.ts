import path from 'node:path'
import express from 'express'
import compression from 'compression'
import cors from 'cors'
import helmet from 'helmet'
import api from './routers/api'

export const app = express()
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(compression())
app.use(cors())
app.use(express.json({ limit: '1mb' }))
app.use('/api', api)

const clientDist = path.resolve(__dirname, '../client')
app.use(express.static(clientDist))
app.use('/api', (_req, res) =>
  res.status(404).json({ message: 'API endpoint not found.' }),
)
app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')))

app.use(
  (
    error: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error('Request failed:', error)
    const duplicate =
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 11000
    res
      .status(duplicate ? 409 : 500)
      .json({
        message: duplicate
          ? 'That name is already in use.'
          : 'Unexpected server error.',
      })
  },
)

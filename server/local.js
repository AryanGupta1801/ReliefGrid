import express from 'express'
import desk from '../api/desk.js'
const app = express()
app.use('/api/desk', desk)
if (process.argv.includes('--dev')) {
  const vite = await import('vite')
  app.use((await vite.createServer({ server: { middlewareMode: true }, appType: 'spa' })).middlewares)
} else app.use(express.static('dist'))
const port = Number(process.env.PORT) || 3300
app.listen(port, () => console.log('ReliefGrid ready at http://localhost:' + port))

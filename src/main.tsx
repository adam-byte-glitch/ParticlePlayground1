import React from 'react'
import { createRoot } from 'react-dom/client'
import App from '../App'

const container = document.getElementById('root')
if (!container) throw new Error('Root container not found')
try {
  const root = createRoot(container)
  root.render(<App />)
  const g = document.getElementById('global-debug')
  if (g) g.textContent = ''
} catch (err) {
  const g = document.getElementById('global-debug')
  if (g) g.textContent = 'mount error: ' + (err instanceof Error ? err.stack : String(err))
  throw err
}



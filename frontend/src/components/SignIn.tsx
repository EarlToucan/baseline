// Sign-in for the proof of concept. A real deployment would swap this for single sign-on (Entra ID).

import { useState, type FormEvent } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { api, ApiError, type User } from '../api'
import Logo from './Logo'

export default function SignIn({ onSignedIn }: { onSignedIn: (u: User) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('csrf/')
      const r = await api<{ user: User }>('login/', { method: 'POST', body: { username, password } })
      onSignedIn(r.user)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Can't reach Baseline. Is the backend running?")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', p: 2 }}>
      <Box component="form" onSubmit={submit} sx={{ width: 'min(360px, 100%)', display: 'grid', gap: 2 }}>
        <Box sx={{ color: 'text.primary', mb: 2 }}><Logo height={28} /></Box>
        <Typography variant="h2" component="h1" sx={{ fontSize: 32 }}>Sign in</Typography>
        <TextField label="Username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus required />
        <TextField label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        {error && <Typography role="alert" variant="body2" sx={{ color: 'error.main' }}>{error}</Typography>}
        <Button type="submit" variant="contained" color="primary" disabled={busy} sx={{ justifySelf: 'start' }}>Sign in</Button>
      </Box>
    </Box>
  )
}

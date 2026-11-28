// The feedback popup: it hangs under the Feedback button. Pick Idea, Problem or
// Question, type a message, and choose whether to include the page you're on and a
// picture of it. The picture is taken as the popup opens (so the popup isn't in it)
// and shown as a thumbnail; untick to leave it out. Sends to the Feedback table,
// which admins read.

import { useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Dialog from '@mui/material/Dialog'
import FormControlLabel from '@mui/material/FormControlLabel'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { toJpeg } from 'html-to-image'
import { api } from '../api'
import { sizes } from '../theme'

const KINDS = [['idea', 'Idea'], ['problem', 'Problem'], ['question', 'Question']] as const

export default function FeedbackDialog({ open, onClose, page }: { open: boolean; onClose: () => void; page: string }) {
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>('idea')
  const [message, setMessage] = useState('')
  const [includePage, setIncludePage] = useState(true)
  const [shot, setShot] = useState<string | null>(null)
  const [includeShot, setIncludeShot] = useState(true)
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')

  // Take the picture as the popup opens, before it draws.
  useEffect(() => {
    if (!open) return
    const root = document.getElementById('root')
    if (!root) return
    let gone = false
    toJpeg(root, { quality: 0.72, pixelRatio: 1, cacheBust: true, skipFonts: false })
      .then((url) => { if (!gone) setShot(url) })
      .catch(() => { /* no picture: the checkbox just doesn't show */ })
    return () => { gone = true }
  }, [open])

  const close = () => { onClose(); setTimeout(() => { setState('idle'); setMessage(''); setShot(null) }, 300) }
  const send = async () => {
    setState('sending')
    try {
      await api('feedback/', { method: 'POST', body: { kind, message, page: includePage ? page : '', screenshot: includeShot && shot ? shot : '' } })
      setState('sent')
      setTimeout(close, 900)
    } catch {
      setState('failed')
    }
  }

  return (
    <Dialog open={open} onClose={close} aria-labelledby="feedback-title"
      slotProps={{ paper: { sx: { position: 'absolute', top: sizes.line - 6, right: 0, m: 0, mr: 2, width: 380 } }, backdrop: { sx: { bgcolor: 'transparent' } } }}>
      <Box sx={{ p: 2, display: 'grid', gap: 1.5 }}>
        <Typography id="feedback-title" variant="h4" component="h2" sx={{ fontSize: 16 }}>Send feedback</Typography>
        <Box role="radiogroup" aria-label="Kind of feedback" sx={{ display: 'flex' }}>
          {KINDS.map(([k, label]) => (
            <Button key={k} role="radio" aria-checked={kind === k} onClick={() => setKind(k)} variant={kind === k ? 'contained' : 'outlined'}
              color={kind === k ? 'primary' : 'secondary'} sx={{ '& + &': { ml: '-1px' } }}>{label}</Button>
          ))}
        </Box>
        <TextField label="What would make this better?" multiline minRows={3} value={message} onChange={(e) => setMessage(e.target.value)} autoFocus />
        <Box sx={{ display: 'grid', gridTemplateColumns: shot ? '120px 1fr' : '1fr', gap: 1.25, alignItems: 'center' }}>
          {shot && <Box component="img" src={shot} alt="Picture of the page" sx={{ width: 120, height: 68, objectFit: 'cover', objectPosition: 'top left', border: 1, borderColor: includeShot ? 'primary.main' : 'divider', opacity: includeShot ? 1 : 0.4 }} />}
          <Box>
            {shot && <FormControlLabel control={<Checkbox checked={includeShot} onChange={(e) => setIncludeShot(e.target.checked)} />}
              label={<Typography variant="body2">Include a screenshot</Typography>} />}
            <FormControlLabel control={<Checkbox checked={includePage} onChange={(e) => setIncludePage(e.target.checked)} />}
              label={<Typography variant="body2">Include the page ({page})</Typography>} />
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
          {state === 'sent' && <Typography variant="body2" sx={{ mr: 'auto', color: 'success.main' }}>Thanks, sent.</Typography>}
          {state === 'failed' && <Typography variant="body2" sx={{ mr: 'auto', color: 'error.main' }}>That didn't send. Try again?</Typography>}
          <Button onClick={close}>Cancel</Button>
          <Button variant="contained" color="primary" onClick={send} disabled={!message.trim() || state === 'sending' || state === 'sent'}>Send</Button>
        </Box>
      </Box>
    </Dialog>
  )
}

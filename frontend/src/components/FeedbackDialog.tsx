// The feedback popup: pick Idea, Problem or Question, type a message, and choose whether
// to include the page you're on. Sends to the Feedback table, which admins can read.

import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import FormControlLabel from '@mui/material/FormControlLabel'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { api } from '../api'

const KINDS = [['idea', 'Idea'], ['problem', 'Problem'], ['question', 'Question']] as const

export default function FeedbackDialog({ open, onClose, page }: { open: boolean; onClose: () => void; page: string }) {
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>('idea')
  const [message, setMessage] = useState('')
  const [includePage, setIncludePage] = useState(true)
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')

  const close = () => { onClose(); setTimeout(() => { setState('idle'); setMessage('') }, 300) }
  const send = async () => {
    setState('sending')
    try {
      await api('feedback/', { method: 'POST', body: { kind, message, page: includePage ? page : '' } })
      setState('sent')
      setTimeout(close, 900)
    } catch {
      setState('failed')
    }
  }

  return (
    <Dialog open={open} onClose={close} aria-labelledby="feedback-title">
      <Box sx={{ p: 2.25, display: 'grid', gap: 1.5 }}>
        <Typography id="feedback-title" variant="h4" component="h2" sx={{ fontSize: 18 }}>Send feedback</Typography>
        <Box role="radiogroup" aria-label="Kind of feedback" sx={{ display: 'flex', gap: 0.75 }}>
          {KINDS.map(([k, label]) => (
            <Chip key={k} label={label} role="radio" aria-checked={kind === k} clickable onClick={() => setKind(k)}
              color={kind === k ? 'primary' : 'default'} variant={kind === k ? 'filled' : 'outlined'} />
          ))}
        </Box>
        <TextField label="What would you like to tell us?" multiline minRows={4} value={message} onChange={(e) => setMessage(e.target.value)} autoFocus />
        <FormControlLabel control={<Checkbox checked={includePage} onChange={(e) => setIncludePage(e.target.checked)} />}
          label={<Typography variant="body2">Include the page I'm on</Typography>} />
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

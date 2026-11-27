// The profile drop-down: it hangs from the bottom line of the top bar and slides down
// from under it. Clicking outside, pressing Escape or the profile button again closes it.

import { useEffect } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'
import type { User } from '../api'
import { sizes } from '../theme'

const down = keyframes`from { transform: translateY(-100%) } to { transform: none }`

type Item = { label: string; note?: string; href?: string; onClick?: () => void }

export default function ProfileMenu({ user, onClose, onSignOut }: { user: User; onClose: () => void; onSignOut: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onClose])

  const items: Item[] = [
    ...(user.is_staff ? [{ label: 'Admin', note: 'Admins only', href: '/admin/' }] : []),
    // The links for these get added once the company pages exist.
    { label: 'User guide', note: 'Not linked yet' },
    { label: 'SharePoint', note: 'Not linked yet' },
    { label: 'Log out', onClick: onSignOut },
  ]

  return (
    <>
      <Box onClick={onClose} sx={{ position: 'fixed', inset: 0, zIndex: 20 }} />
      <Box sx={{ position: 'absolute', right: 0, top: sizes.bar, zIndex: 21, overflow: 'hidden', pl: 3, pb: 3, pointerEvents: 'none' }}>
        <Box role="menu" aria-label="Profile"
          sx={{ mr: 2, minWidth: 210, bgcolor: 'surface.base', border: 1, borderTop: 0, borderColor: 'surface.strong', pointerEvents: 'auto',
            boxShadow: '0 10px 24px rgba(18, 34, 43, .14)', animation: `${down} .28s cubic-bezier(.65, 0, .35, 1)`,
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}>
          <Box sx={{ px: 1.75, py: 1.5, borderBottom: 1, borderColor: 'surface.strong' }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{user.name}</Typography>
            <Typography variant="mono" sx={{ color: 'text.secondary' }}>{user.email || user.username}</Typography>
          </Box>
          {items.map((it) => (
            <Box key={it.label} role="menuitem" component={it.href ? 'a' : 'button'} href={it.href} onClick={it.onClick}
              aria-disabled={!it.href && !it.onClick}
              sx={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center', gap: 2, px: 1.75, py: 1.25, font: 'inherit', fontSize: 12,
                color: 'inherit', textDecoration: 'none', bgcolor: 'transparent', border: 0, borderBottom: 1, borderColor: 'surface.soft', textAlign: 'left',
                cursor: it.href || it.onClick ? 'pointer' : 'default', opacity: it.href || it.onClick ? 1 : 0.6,
                '&:last-of-type': { borderBottom: 0 }, '&:hover': { bgcolor: it.href || it.onClick ? 'surface.raise' : 'transparent' } }}>
              {it.label}
              {it.note && <Typography variant="mono" sx={{ color: 'text.secondary' }}>{it.note}</Typography>}
            </Box>
          ))}
        </Box>
      </Box>
    </>
  )
}

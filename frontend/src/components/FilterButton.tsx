// A pill on a page bar that opens a short list to pick from. It fills in while
// the filter is narrowing things, so you can see at a glance what's switched on.

import Button from '@mui/material/Button'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import { useMenu } from './useMenu'

type Props = { label: string; on: boolean; value: string; options: string[]; onPick: (v: string) => void }

export default function FilterButton({ label, on, value, options, onPick }: Props) {
  const m = useMenu()
  return (
    <>
      <Button variant={on ? 'contained' : 'outlined'} aria-haspopup="menu" onClick={m.open}>{label}</Button>
      <Menu anchorEl={m.el} open={!!m.el} onClose={m.close}>
        {options.map((o) => <MenuItem key={o} dense selected={o === value} onClick={() => { onPick(o); m.close() }}>{o}</MenuItem>)}
      </Menu>
    </>
  )
}

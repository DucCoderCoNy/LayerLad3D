import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Box3, Vector3 } from 'three'
import { buildKobraX } from './kobraX.js'
import { buildA1Mini } from './a1Mini.js'
import { buildSparkxI7 } from './sparkxI7.js'

const BUILDERS = { kobraX: buildKobraX, a1Mini: buildA1Mini, sparkxI7: buildSparkxI7 }

/** Mô hình 3D riêng của dòng máy, tự thu nhỏ vừa khung size = [rộng, cao, sâu], đáy đặt ở y = 0, căn giữa.
 *  Chỉ vẽ lại liên tục khi máy đang in hoặc đầu in còn đang di chuyển – đứng yên thì không tốn sức máy tính. */
export default function PrinterModel({ id, state, pct = 0, hex, spool, live = null, size = [0.9, 0.66, 0.62] }) {
  const kit = useMemo(() => BUILDERS[id](), [id])
  const fit = useMemo(() => {
    const b = new Box3().setFromObject(kit.object), s = new Vector3(), c = new Vector3(); b.getSize(s); b.getCenter(c)
    const k = Math.min(size[0] / s.x, size[1] / s.y, size[2] / s.z)
    return { k, off: [-c.x * k, -b.min.y * k, -c.z * k] }
  }, [kit, size[0], size[1], size[2]]) // eslint-disable-line
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => () => kit.dispose(), [kit])
  const lv = live ? `${live.nz}|${live.bed}` : ''
  useEffect(() => { kit.setStatus(state, pct, { hex, spool, live: live && { nz: live.nz, bed: live.bed } }); invalidate() }, [kit, state, Math.round(pct * 200), hex, spool, lv]) // eslint-disable-line
  useFrame((s, dt) => { if (kit.tick(Math.min(dt, 0.05), s.clock.elapsedTime)) s.invalidate() })
  return <group position={fit.off} scale={fit.k}><primitive object={kit.object} /></group>
}
export const hasBuilder = (id) => !!BUILDERS[id]

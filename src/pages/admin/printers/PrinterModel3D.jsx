import { Component } from 'react'
import { Canvas } from '@react-three/fiber'
import { Bounds, OrbitControls } from '@react-three/drei'
import PrinterModel from './models/PrinterModel.jsx'

class GLGuard extends Component {
  state = { err: null }
  static getDerivedStateFromError(err) { return { err } }
  render() { return this.state.err ? <p className="grid h-full place-items-center p-4 text-center text-xs text-zinc-500">Máy này không hiển thị được 3D.</p> : this.props.children }
}

/** Mô hình 3D của 1 máy trong panel chi tiết: tự canh vừa khung khi mở (không cần kéo chuột); vẫn xoay/phóng to được nếu muốn */
export default function PrinterModel3D({ id, state, pct, hex, spool, live }) {
  return (
    <GLGuard>
      <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: [1.1, 0.75, 1.5], fov: 35 }} onCreated={({ gl }) => { gl.localClippingEnabled = true }}>
        <hemisphereLight args={['#ffffff', '#cbd5e1', 0.9]} />
        <directionalLight position={[3, 5, 4]} intensity={1.1} />
        <directionalLight position={[-3, 2, -2]} intensity={0.4} />
        <Bounds fit clip observe margin={1.12}>
          <PrinterModel id={id} state={state} pct={pct} hex={hex} spool={spool} live={live} size={[1, 1, 1]} />
        </Bounds>
        <OrbitControls makeDefault enableDamping enablePan={false} minDistance={0.6} maxDistance={6} />
      </Canvas>
    </GLGuard>
  )
}

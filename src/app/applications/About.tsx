import { Laptop } from 'lucide-react'
import { useDeviceStore } from '../../store/device'
export default function About() {
  const { hardware, storage } = useDeviceStore()
  return (
    <div className="about-app">
      <Laptop size={105} strokeWidth={1} />
      <h2>PratapSetu</h2>
      <span className="about-version">Your developer workspace, connected.</span>
      <dl>
        <div>
          <dt>Version</dt>
          <dd>1.0.0</dd>
        </div>
        <div>
          <dt>Built with</dt>
          <dd>React & TypeScript</dd>
        </div>
        <div>
          <dt>Memory</dt>
          <dd>
            {hardware.reportedMemoryGB !== null
              ? `~${hardware.reportedMemoryGB} GB reported`
              : 'Not exposed by browser'}
          </dd>
        </div>
        <div>
          <dt>Storage</dt>
          <dd>
            {storage.usedBytes !== null
              ? `${(storage.usedBytes / 1024 ** 2).toFixed(1)} MB used locally`
              : 'Local to your browser'}
          </dd>
        </div>
      </dl>
      <small>
        An independent browser workspace.
        <br />
        Built for learning, creating, and exploring.
      </small>
    </div>
  )
}

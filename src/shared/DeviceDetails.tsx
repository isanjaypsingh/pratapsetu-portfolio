import {
  batteryLabel,
  bluetoothLabel,
  chooseBluetoothDevice,
  networkLabel,
  useDeviceStore,
} from '../store/device'

export function DeviceDetails({ compact = false }: { readonly compact?: boolean }) {
  const { battery, network, bluetooth, hardware, storage } = useDeviceStore()
  return (
    <section
      className={compact ? 'device-details compact-device-details' : 'device-details'}
      aria-label="Device information"
    >
      <dl>
        <div>
          <dt>Battery</dt>
          <dd>{batteryLabel(battery)}</dd>
        </div>
        <div>
          <dt>Network</dt>
          <dd>{networkLabel(network)}</dd>
        </div>
        {network.effectiveType && (
          <div>
            <dt>Connection</dt>
            <dd>
              {network.effectiveType.toUpperCase()}
              {network.downlink !== null ? ` · ~${network.downlink} Mb/s` : ''}
            </dd>
          </div>
        )}
        <div>
          <dt>Bluetooth</dt>
          <dd>{bluetoothLabel(bluetooth)}</dd>
        </div>
        {!compact && (
          <>
            {network.rtt !== null && (
              <div>
                <dt>Estimated latency</dt>
                <dd>{network.rtt} ms</dd>
              </div>
            )}
            <div>
              <dt>Logical processors</dt>
              <dd>{hardware.logicalProcessors ?? 'Not exposed'}</dd>
            </div>
            <div>
              <dt>Reported memory</dt>
              <dd>
                {hardware.reportedMemoryGB !== null
                  ? `~${hardware.reportedMemoryGB} GB`
                  : 'Not exposed'}
              </dd>
            </div>
            <div>
              <dt>Browser storage</dt>
              <dd>
                {storage.usedBytes !== null
                  ? `${(storage.usedBytes / 1024 ** 2).toFixed(1)} MB used`
                  : 'Unavailable'}
              </dd>
            </div>
            {storage.quotaBytes !== null && (
              <div>
                <dt>Origin quota</dt>
                <dd>{(storage.quotaBytes / 1024 ** 3).toFixed(1)} GB</dd>
              </div>
            )}
          </>
        )}
      </dl>
      {bluetooth.devices.length > 0 && (
        <div className="authorized-devices">
          <strong>Authorized Bluetooth devices</strong>
          <ul>
            {bluetooth.devices.map((device) => (
              <li key={device.id}>{device.name ?? 'Unnamed device'}</li>
            ))}
          </ul>
        </div>
      )}
      {!compact && bluetooth.canChoose && (
        <button
          className="secondary-button"
          disabled={bluetooth.choosing}
          onClick={() => {
            void chooseBluetoothDevice()
          }}
        >
          {bluetooth.choosing ? 'Waiting for device selection...' : 'Choose Bluetooth device'}
        </button>
      )}
      {bluetooth.error && (
        <p role="alert" className="device-error">
          {bluetooth.error}
        </p>
      )}
      {!compact && (
        <p className="device-note">
          Reported by this browser. Wi-Fi names, radio power, system volume, and monitor brightness
          are not accessible to web pages. Bluetooth access requires permission; authorized devices
          are not necessarily connected.
        </p>
      )}
    </section>
  )
}

'use client';
import { useEffect, useState } from 'react';
import { Menu } from '../menu';
import { Icon } from '../watch/icon';
import type { Choices, Request, Studio } from './use-studio';

/** Before recording: name it if you like, choose what goes in, start. */
export function Setup({ s, request }: { s: Studio; request?: Request }) {
  const { choices: c, can } = s;
  const flip = (k: keyof Choices) => s.setChoices({ ...c, [k]: !c[k] });
  const nothing = !c.screen && !c.camera;
  const devices = useDevices();
  return (
    <form
      className="player"
      style={{ '--ar': 16 / 9 } as React.CSSProperties}
      onSubmit={e => {
        e.preventDefault();
        void s.actions.open();
      }}
    >
      <div className="screen world lobby">
        {request ? (
          <>
            <p className="lobby-from">{request.from} asks you to show</p>
            <h1 className="big" data-long={request.title.length > 34}>
              {request.title}
            </h1>
            {request.message && <p className="lobby-more">{request.message}</p>}
          </>
        ) : (
          <textarea
            className="big"
            aria-label="Title"
            placeholder="What will you show?"
            rows={1}
            maxLength={160}
            autoFocus
            data-long={s.title.length > 34}
            value={s.title}
            onChange={e => s.setTitle(e.target.value.replace(/\n/g, ''))}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.currentTarget.form!.requestSubmit();
              }
            }}
          />
        )}
        <div className="lobby-go">
          {request && (
            <input
              aria-label="Your name"
              placeholder="Your name"
              required
              maxLength={60}
              autoComplete="name"
              value={s.guest}
              onChange={e => s.setGuest(e.target.value)}
            />
          )}
          <button className="btn large" disabled={nothing || s.opening}>
            <i className="dot" />
            {s.opening ? (c.screen ? 'Pick what to show' : 'Allow your camera') : c.screen ? 'Start recording' : 'Turn on camera'}
          </button>
        </div>
      </div>
      <div className="deck">
        <div className="tools">
          {can.screen && (
            <Switch icon="screen" on={c.screen} onClick={() => flip('screen')}>
              Screen
            </Switch>
          )}
          {can.screen && c.screen && (
            <Switch icon="crop" on={c.part} onClick={() => flip('part')}>
              Part of it
            </Switch>
          )}
          <span className="with-device">
            <Switch icon="camera" on={c.camera} onClick={() => flip('camera')}>
              Camera
            </Switch>
            {c.camera && (
              <Device
                label="Which camera"
                kind="videoinput"
                devices={devices}
                id={c.cameraId}
                onPick={cameraId => s.setChoices({ ...c, cameraId })}
              />
            )}
          </span>
          <span className="with-device">
            <Switch icon="mic" on={c.mic} onClick={() => flip('mic')}>
              Mic
            </Switch>
            {c.mic && (
              <Device
                label="Which microphone"
                kind="audioinput"
                devices={devices}
                id={c.micId}
                onPick={micId => s.setChoices({ ...c, micId })}
              />
            )}
          </span>
        </div>
        <span className="grow" />
        <Menu label="Recording settings" up stay>
          {c.screen && (
            <label className="c">
              <input type="checkbox" checked={c.sound} onChange={() => flip('sound')} />
              Sound from my computer
            </label>
          )}
          <label className="c">
            <input type="checkbox" checked={c.hd} onChange={() => flip('hd')} />
            Full HD
          </label>
          {can.transcript && (
            <label className="c">
              <input type="checkbox" checked={c.transcript} onChange={() => flip('transcript')} />
              <span>
                Transcript<small>Your browser sends your voice to its own speech service (Google, in Chrome).</small>
              </span>
            </label>
          )}
        </Menu>
      </div>
      {!can.screen && <p className="notice">Phones record with the camera. To show a screen, open Loop on a computer.</p>}
      {nothing && <p className="notice">Turn on your screen or your camera.</p>}
      {s.error && (
        <p className="notice" role="alert">
          {s.error}
        </p>
      )}
    </form>
  );
}

/** The browser tells us their names only after you have allowed a microphone or camera once. */
function useDevices() {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => {
    const media = navigator.mediaDevices;
    if (!media) return;
    const look = () =>
      void media.enumerateDevices().then(
        all => setDevices(all.filter(d => d.label && d.deviceId !== 'default' && d.deviceId !== 'communications')),
        () => {},
      );
    look();
    media.addEventListener('devicechange', look);
    return () => media.removeEventListener('devicechange', look);
  }, []);
  return devices;
}

type DeviceProps = { label: string; kind: MediaDeviceKind; devices: MediaDeviceInfo[]; id: string; onPick: (id: string) => void };

/** A small arrow on the switch. Only there when there is something to choose. */
function Device({ label, kind, devices, id, onPick }: DeviceProps) {
  const found = devices.filter(d => d.kind === kind);
  if (found.length < 2) return null;
  return (
    <span className="device">
      <Icon name="down" size={18} />
      <select aria-label={label} title={label} value={id} onChange={e => onPick(e.target.value)}>
        <option value="">Chosen by your browser</option>
        {found.map(d => (
          <option key={d.deviceId} value={d.deviceId}>
            {d.label}
          </option>
        ))}
      </select>
    </span>
  );
}

function Switch({
  icon,
  on,
  onClick,
  children,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" className="tool switch" aria-pressed={on} onClick={onClick}>
      <Icon name={icon} />
      <span>{children}</span>
    </button>
  );
}

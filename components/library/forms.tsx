'use client';
import { useState } from 'react';
import { call } from '@/lib/call';
import { Copy, Dialog, useAct } from '../bits';

export type FormName = 'ask' | 'folder' | 'name' | 'space' | 'password';
const TITLES: Record<FormName, string> = {
  ask: 'Ask for a video',
  folder: 'New folder',
  name: 'Rename workspace',
  space: 'New workspace',
  password: 'Change password',
};

/** The small forms behind the library's buttons. */
export function Forms({
  name,
  base,
  spaceName,
  onClose,
  onDone,
}: {
  name: FormName | null;
  base: string;
  spaceName: string;
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [link, setLink] = useState('');
  const { busy, error, setError, act } = useAct();
  const close = () => {
    setLink('');
    setError('');
    onClose();
  };

  const save = async (f: Record<string, FormDataEntryValue>) => {
    if (name === 'space') {
      const r = await call('workspaces', 'POST', f);
      location.href = `/w/${r.id}`;
      return;
    }
    if (name === 'ask') {
      const r = await call(`${base}/requests`, 'POST', f);
      setLink(`${location.origin}/r/${r.token}`);
      await onDone();
      return;
    }
    if (name === 'folder') await call(`${base}/folders`, 'POST', f);
    if (name === 'name') await call(base, 'PATCH', f);
    if (name === 'password') await call('auth/password', 'POST', f);
    close();
    await onDone();
  };

  return (
    <Dialog open={!!name} onClose={close} title={name ? TITLES[name] : ''}>
      {link ? (
        <>
          <p>Send this link. They can record without an account, and the video arrives in your library.</p>
          <input readOnly value={link} aria-label="Link" onFocus={e => e.target.select()} />
          <Copy text={link} className="btn rec">
            Copy link
          </Copy>
        </>
      ) : (
        <form
          className="stack"
          onSubmit={e => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget));
            void act(() => save(f));
          }}
        >
          {name === 'ask' && (
            <>
              <label className="f">
                What should they show you?
                <input name="title" required maxLength={120} placeholder="The checkout bug on your phone" autoFocus />
              </label>
              <label className="f">
                More detail (optional)
                <textarea name="message" maxLength={1000} />
              </label>
            </>
          )}
          {name === 'password' && (
            <>
              <label className="f">
                Current password
                <input name="current" type="password" required autoComplete="current-password" />
              </label>
              <label className="f">
                New password
                <input name="next" type="password" required minLength={10} autoComplete="new-password" />
              </label>
              <p className="small dim">This signs you out everywhere else.</p>
            </>
          )}
          {(name === 'folder' || name === 'name' || name === 'space') && (
            <label className="f">
              Name
              <input name="name" required maxLength={60} defaultValue={name === 'name' ? spaceName : ''} autoFocus />
            </label>
          )}
          {error && (
            <p className="err" role="alert">
              {error}
            </p>
          )}
          <button className="btn rec" disabled={busy}>
            {name === 'ask' ? 'Create link' : 'Save'}
          </button>
        </form>
      )}
    </Dialog>
  );
}

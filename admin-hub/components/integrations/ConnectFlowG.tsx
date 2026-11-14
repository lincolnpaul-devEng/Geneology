'use client';

import { useState } from 'react';
import { GButton, GDialog, GField, GInput, GSheet, GTag } from '@/components/g';
import { useConnectFlow } from '@/components/ConnectFlow';
import { useComposioConnect } from '@/components/composio/useComposioConnect';

/**
 * A connection's footer under the GladOS style (SPEC S05 F05.72): the state
 * as a tag, and Connect opening the paste-a-key form in a sheet rather than
 * inline. Same endpoint and rules as the Classic ConnectFlow: connected is
 * never faked, a stored key on a connector-less tile reads "Key saved".
 * Disconnect removes stored keys, so it asks first (§3.1.8).
 *
 * When `composioAvailable` is true, the Connect button starts an OAuth flow
 * through Composio instead of showing the key-paste form.
 */
export function ConnectFlowG({
  slug,
  name,
  connected,
  keySaved,
  keys,
  guidance,
  composioAvailable,
  composioAccountId,
}: {
  slug: string;
  /** Tool name for the sheet title. */
  name: string;
  connected: boolean;
  keySaved: boolean;
  keys: string[];
  guidance?: string;
  composioAvailable?: boolean;
  composioAccountId?: string;
}) {
  const { open, setOpen, values, setValues, busy, error, setError, save, disconnect } = useConnectFlow(slug);
  const composio = useComposioConnect(slug);
  const [confirm, setConfirm] = useState(false);
  const missing = keys.some((k) => !(values[k] ?? '').trim());

  // Composio OAuth path: the button starts the OAuth flow instead of opening
  // the key-paste sheet.
  const isComposioConnected = !!composioAccountId;
  const showComposioConnect = composioAvailable && !connected && !keySaved;

  return (
    <div className="kg-connect">
      {connected ? (
        <GTag tone="ok" dot>
          {isComposioConnected ? 'Connected' : 'Connected'}
        </GTag>
      ) : keySaved ? (
        <GTag tone="warn" dot title="A key is stored; the connector has not reported connected">
          Key saved
        </GTag>
      ) : (
        <GTag tone="outline">Not connected</GTag>
      )}
      {connected || keySaved ? (
        keySaved ? (
          <GButton variant="sm" busy={busy} onClick={() => setConfirm(true)}>
            Disconnect
          </GButton>
        ) : isComposioConnected ? (
          <GButton variant="sm" busy={composio.busy} onClick={() => setConfirm(true)}>
            Disconnect
          </GButton>
        ) : (
          <span className="kg-cap" title="Credentials managed outside the console (canonical machine files)">
            Managed
          </span>
        )
      ) : showComposioConnect ? (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <GButton variant="sm" busy={composio.busy} onClick={() => void composio.connect()}>
            Connect
          </GButton>
          {keys.length > 0 && (
            <GButton variant="sm" onClick={() => setOpen(true)} title="Enter API key manually">
              Key
            </GButton>
          )}
        </div>
      ) : keys.length > 0 ? (
        <GButton variant="sm" onClick={() => setOpen(true)}>
          Connect
        </GButton>
      ) : (
        <span className="kg-cap" title={guidance ?? 'Connects through local setup, not a pasted key'}>
          Local setup
        </span>
      )}

      {composio.error && <p className="kg-err-line">{composio.error}</p>}

      <GSheet
        open={open}
        onClose={() => {
          setOpen(false);
          setError(null);
        }}
        title={`Connect ${name}`}
        caption="Keys are written to .env.local on this host only, never to git."
        width={480}
        footer={
          <>
            <GButton
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
            >
              Cancel
            </GButton>
            <GButton variant="ink" busy={busy} disabled={missing} disabledReason="Fill in every key first" onClick={() => void save()}>
              Save and connect
            </GButton>
          </>
        }
      >
        <div className="kg-form kg-form-wide">
          {keys.map((k) => (
            <GField key={k} label={<code data-mono-ok="">{k}</code>} htmlFor={`connect-${slug}-${k}`}>
              <GInput
                id={`connect-${slug}-${k}`}
                type="password"
                autoComplete="off"
                value={values[k] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))}
              />
            </GField>
          ))}
          {error && <p className="kg-err-line">{error}</p>}
        </div>
      </GSheet>

      <GDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Disconnect ${name}?`}
        confirmLabel="Disconnect"
        tone="danger"
        busy={busy || composio.busy}
        onConfirm={() => {
          setConfirm(false);
          if (isComposioConnected && composioAccountId) {
            void composio.disconnect(composioAccountId);
          } else {
            void disconnect();
          }
        }}
      >
        <p className="kg-body">
          {isComposioConnected
            ? `The OAuth connection for ${name} will be revoked.`
            : `The stored keys for ${name} are removed from .env.local on this host.`}
        </p>
      </GDialog>
    </div>
  );
}

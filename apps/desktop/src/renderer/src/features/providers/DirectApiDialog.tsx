import { useState } from 'react';
import type { ModelEndpoint } from '@appubot/protocol';
import { Check, RefreshCw } from '../../components/ui/icons';
import { Button, Dialog, Field, Input, SettingsSegmented } from '../../components/ui';
import { call } from '../../lib/actions';
import { byId, pushToast, setState, upsertBy, useStore } from '../../lib/store';
import { useThisComputer } from '../cloud/thisComputer';
import { refreshProviders } from './ProviderRow';
import { reloadEndpoints } from './endpoints';

type PresetId = 'openai' | 'gemini' | 'openrouter' | 'custom';

interface DirectPreset {
  id: PresetId;
  label: string;
  name: string;
  baseUrl: string;
  model: string;
  keyPlaceholder: string;
}

const DIRECT_PRESETS: readonly DirectPreset[] = [
  { id: 'openai', label: 'OpenAI', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o', keyPlaceholder: 'sk-...' },
  { id: 'gemini', label: 'Gemini', name: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash', keyPlaceholder: 'AIza...' },
  { id: 'openrouter', label: 'OpenRouter', name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'anthropic/claude-sonnet-4', keyPlaceholder: 'sk-or-...' },
  { id: 'custom', label: 'Custom', name: 'Direct API', baseUrl: '', model: '', keyPlaceholder: 'API key (optional for local servers)' },
];

/** Ensure OpenCode is turned on when installed so Direct API models are immediately usable. */
async function enableOpenCodeIfInstalled(): Promise<string | undefined> {
  const oc = useStore.getState().providers.find((p) => p.id === 'opencode');
  if (!oc || !oc.installed) return 'Install OpenCode in Settings › Bots › Agents to use Direct API models.';
  if (oc.enabled) return undefined;
  const res = await call('providers.upsert', {
    id: oc.id, name: oc.name, description: oc.description, command: oc.command, args: oc.args, env: oc.env, icon: oc.icon, enabled: true, installHint: oc.installHint,
  });
  if (res) setState((s) => ({ providers: upsertBy(s.providers, res, byId) }));
  return undefined;
}

function guessPreset(edit?: ModelEndpoint): PresetId {
  if (!edit) return 'openai';
  if (edit.baseUrl.includes('api.openai.com')) return 'openai';
  if (edit.baseUrl.includes('generativelanguage.googleapis.com')) return 'gemini';
  if (edit.baseUrl.includes('openrouter.ai')) return 'openrouter';
  return 'custom';
}

/**
 * Direct API connection dialog: lets users connect OpenAI-style, Gemini (OpenAI-compatible),
 * OpenRouter, or any custom endpoint directly with Base URL + API Key + Model name.
 * Stored locally in `<dataDir>/model-endpoints.json` (mode 0600) via `endpoints.save`.
 */
export function DirectApiDialog({ edit, onClose }: { edit?: ModelEndpoint; onClose: () => void }) {
  const computer = useThisComputer();
  const initialPreset = guessPreset(edit);
  const start = DIRECT_PRESETS.find((p) => p.id === initialPreset)!;
  const [preset, setPreset] = useState<PresetId>(initialPreset);
  const [name, setName] = useState(edit?.name ?? start.name);
  const [baseUrl, setBaseUrl] = useState(edit?.baseUrl ?? start.baseUrl);
  const [apiKey, setApiKey] = useState('');
  const [modelText, setModelText] = useState(edit?.models.join(', ') ?? start.model);
  const [foundModels, setFoundModels] = useState<string[]>([]);
  const [probing, setProbing] = useState(false);
  const [verified, setVerified] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  const applyPreset = (id: PresetId) => {
    setPreset(id);
    setVerified(false);
    setFoundModels([]);
    setError(undefined);
    if (edit) return;
    const p = DIRECT_PRESETS.find((x) => x.id === id)!;
    setName(p.name);
    setBaseUrl(p.baseUrl);
    setModelText(p.model);
  };

  const parsedModels = () => [...new Set(modelText.split(/[,\n]+/).map((m) => m.trim()).filter(Boolean))];

  const fetchModels = async () => {
    if (!baseUrl.trim()) return setError('Enter a base URL first.');
    setProbing(true);
    setError(undefined);
    setVerified(false);
    const res = await call('endpoints.probe', {
      id: edit?.id,
      baseUrl: baseUrl.trim(),
      api: 'chat',
      ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
    }, { errorTitle: 'Could not fetch models' });
    setProbing(false);
    if (!res) return;
    if (!res.ok) return setError(res.error ?? 'Could not list models from this endpoint. You can still enter a model name manually.');
    setBaseUrl(res.baseUrl);
    setFoundModels(res.models);
    setVerified(true);
    if (!modelText.trim() && res.models.length) setModelText(res.models[0]!);
  };

  const save = async () => {
    const models = parsedModels();
    if (!name.trim()) return setError('Enter a connection name.');
    if (!baseUrl.trim()) return setError('Enter a base URL.');
    if (!models.length) return setError('Enter at least one model name.');
    setSaving(true);
    setError(undefined);
    const res = await call('endpoints.save', {
      id: edit?.id,
      kind: 'openai',
      api: 'chat',
      name: name.trim(),
      baseUrl: baseUrl.trim(),
      models,
      ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
    }, { errorTitle: `Could not save ${name.trim()}` });
    if (!res) { setSaving(false); return; }
    const hint = await enableOpenCodeIfInstalled();
    await Promise.all([reloadEndpoints(), refreshProviders()]);
    setSaving(false);
    pushToast({
      title: edit ? `Updated ${res.name}` : `Connected ${res.name}`,
      body: hint ?? `Saved locally on ${computer.name} with ${res.models.length} model${res.models.length === 1 ? '' : 's'}.`,
      level: hint ? 'warning' : 'success',
    });
    onClose();
  };

  const activePreset = DIRECT_PRESETS.find((p) => p.id === preset)!;

  return (
    <Dialog
      open
      onClose={onClose}
      size="md"
      title={edit ? `Edit ${edit.name}` : 'Direct API'}
      description={`Connect directly with an OpenAI-compatible API (OpenAI, Gemini, OpenRouter, or custom). Keys are saved locally on ${computer.name} (file mode 0600) and never sent to any cloud account.`}
      footer={
        <>
          <Button variant="ghost" className="me-auto" icon={RefreshCw} loading={probing} onClick={() => void fetchModels()}>
            Fetch models
          </Button>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={saving} onClick={() => void save()}>
            {edit ? 'Save changes' : 'Save connection'}
          </Button>
        </>
      }
    >
      <form className="flex flex-col gap-3.5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {!edit ? (
          <SettingsSegmented
            label="Provider preset"
            value={preset}
            onChange={(v) => applyPreset(v as PresetId)}
            options={DIRECT_PRESETS.map((p) => ({ value: p.id, label: p.label }))}
          />
        ) : null}

        <Field label="Name" hint="Shown in model pickers and connections list.">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="OpenAI" maxLength={40} autoFocus />
        </Field>

        <Field label="Base URL" hint="OpenAI-compatible endpoint URL (e.g. https://api.openai.com/v1).">
          <Input value={baseUrl} onChange={(e) => { setBaseUrl(e.target.value); setVerified(false); }} placeholder="https://api.openai.com/v1" spellCheck={false} className="font-mono text-copy" />
        </Field>

        <Field label="API Key" hint={`Stored securely on ${computer.name} only (0600 permissions).`}>
          <div className="relative">
            <Input
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={apiKey}
              onChange={(e) => { setApiKey(e.target.value); setVerified(false); }}
              placeholder={edit?.keySaved ? 'Saved — enter a new key to replace' : activePreset.keyPlaceholder}
              className="w-full pe-9 font-mono text-copy"
            />
            {verified ? <Check size={15} strokeWidth={2.4} className="pointer-events-none absolute top-1/2 end-3 -translate-y-1/2 text-success" /> : null}
          </div>
        </Field>

        <Field label="Model name" hint="One model ID, or multiple separated by commas.">
          <Input
            value={modelText}
            onChange={(e) => setModelText(e.target.value)}
            placeholder={activePreset.model || 'gpt-4o, gemini-2.5-flash'}
            spellCheck={false}
            className="font-mono text-copy"
          />
        </Field>

        {foundModels.length ? (
          <div className="flex flex-wrap gap-1.5">
            {foundModels.slice(0, 12).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModelText(m)}
                className="ab-pill rounded-control-sm bg-surface-2 px-2 py-1 font-mono text-note text-fg-2 hover:bg-surface-3 hover:text-fg"
              >
                {m}
              </button>
            ))}
          </div>
        ) : null}

        {error ? <p className="selectable text-ui leading-snug text-danger">{error}</p> : null}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}

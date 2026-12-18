import { Check, CircleAlert, FolderGit2, FolderOpen, Library, Loader2, Lock, Pencil, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { api } from '../lib/api';
import { hostName, shortPath, sourceDetail, type AwsProfile, type ContextTools, type FoundRepo, type Source, type SourceKind } from '../lib/context';
import { useStore } from '../store';
import { SourceIcon } from './SourceIcon';
import '../styles/context.css';

/** How long ago, in a few words. */
function ago(ts: number, now = Date.now()) {
  const min = Math.round((now - ts) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d === 1) return 'yesterday';
  if (d < 7) return `${d} days ago`;
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

const ADDS: { kind: SourceKind; label: string }[] = [
  { kind: 'folder', label: 'Folder or repository' },
  { kind: 'aws', label: 'AWS account' },
  { kind: 'mongo', label: 'MongoDB' },
];

/**
 * The Context page: what Claude may look things up in when you chat about a page. Repositories (on this Mac or
 * cloned by Mewby) and folders, AWS accounts and MongoDB databases. Each chat attaches the ones it needs.
 */
export function ContextView() {
  const [sources, setSources] = useState<Source[] | null>(null);
  const [tools, setTools] = useState<ContextTools | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [adding, setAdding] = useState<SourceKind | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const toast = useStore((s) => s.toast);

  const load = useCallback(async () => {
    try {
      const r = await api.context();
      setSources(r.sources);
      setTools(r.tools);
      setProblem(null);
    } catch (err) {
      setProblem((err as Error).message);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  // While a repository is being cloned or updated, look again every two seconds.
  const syncing = !!sources?.some((s) => s.state === 'syncing');
  useEffect(() => {
    if (!syncing) return;
    const t = window.setInterval(() => void load(), 2000);
    return () => window.clearInterval(t);
  }, [syncing, load]);

  // A source just added is washed in Accent Soft for a moment.
  useEffect(() => {
    if (!fresh) return;
    const t = window.setTimeout(() => setFresh(null), 2400);
    return () => window.clearTimeout(t);
  }, [fresh]);

  const put = (s: Source) => setSources((list) => (list?.some((x) => x.id === s.id) ? list.map((x) => (x.id === s.id ? s : x)) : [...(list ?? []), s]));
  const added = (s: Source) => {
    put(s);
    setAdding(null);
    setFresh(s.id);
    toast(s.state === 'failed' ? { message: `Added “${s.name}”, but it needs a look: ${s.note ?? ''}`, tone: 'error' } : { message: s.state === 'syncing' ? `Cloning “${s.name}”…` : `Added “${s.name}”.` });
  };

  return (
    <div className="view-scroll">
      <div className="context">
        <header className="context-head">
          <h1>Context</h1>
          <p>
            Repositories, folders, AWS accounts and databases Claude can look things up in when you chat about a page. Add them here, then attach the ones a chat needs
            from its Context button.
          </p>
        </header>

        <div className="context-adds" role="group" aria-label="Add a source">
          {ADDS.map((a) => (
            <button
              key={a.kind}
              type="button"
              className={`context-add${adding === a.kind ? ' is-on' : ''}`}
              aria-expanded={adding === a.kind}
              onClick={() => {
                setEditing(null);
                setAdding((k) => (k === a.kind ? null : a.kind));
              }}
            >
              <span className="context-add-icon">
                <SourceIcon kind={a.kind} size={17} />
              </span>
              {a.label}
            </button>
          ))}
        </div>

        {adding && (
          <SourceForm key={adding} kind={adding} tools={tools} sources={sources ?? []} onDone={added} onCancel={() => setAdding(null)} />
        )}

        {problem && !sources && <p className="error-text context-problem">{problem}</p>}

        {sources && !sources.length && !adding && (
          <div className="empty-state context-empty">
            <Library size={28} strokeWidth={1.25} />
            <h2>Nothing for Claude to look in yet</h2>
            <p>Add a repository, an AWS account or a MongoDB database. Then, in a chat about a page, attach it, and Claude can read it to answer.</p>
          </div>
        )}

        {!!sources?.length && (
          <section className="context-group" aria-labelledby="ctx-sources">
            <h2 id="ctx-sources">
              Sources <span className="reminders-count">{sources.length}</span>
            </h2>
            <ul className="context-list">
              {sources.map((s) =>
                editing === s.id ? (
                  <li key={s.id} className="context-row is-editing">
                    <SourceForm
                      kind={s.kind}
                      source={s}
                      tools={tools}
                      sources={sources}
                      onDone={(next) => {
                        put(next);
                        setEditing(null);
                        if (next.state === 'failed') toast({ message: `Saved, but “${next.name}” needs a look: ${next.note ?? ''}`, tone: 'error' });
                      }}
                      onCancel={() => setEditing(null)}
                    />
                  </li>
                ) : (
                  <SourceRow
                    key={s.id}
                    s={s}
                    fresh={fresh === s.id}
                    onChanged={put}
                    onEdit={() => {
                      setAdding(null);
                      setEditing(s.id);
                    }}
                    onRemoved={() => setSources((list) => list?.filter((x) => x.id !== s.id) ?? null)}
                  />
                ),
              )}
            </ul>
          </section>
        )}

        <p className="context-privacy">
          <Lock size={13} aria-hidden />
          <span>
            Claude reads a source only in a chat it’s attached to, through your Claude login, and can’t change anything in it. Keys and connection strings stay on this Mac:
            Claude never sees them, and values that look like secrets are hidden from what it reads.
          </span>
        </p>
      </div>
    </div>
  );
}

/** One source in the list: where it is, how it is, and Check again or Update, Edit and Remove. */
function SourceRow({ s, fresh, onChanged, onEdit, onRemoved }: { s: Source; fresh: boolean; onChanged: (s: Source) => void; onEdit: () => void; onRemoved: () => void }) {
  const [busy, setBusy] = useState<'again' | 'remove' | null>(null);
  const [asking, setAsking] = useState(false);
  const toast = useStore((st) => st.toast);
  const clone = s.kind === 'folder' && !!s.folder.cloned;
  const failedClone = clone && s.state === 'failed' && !(s.kind === 'folder' && s.folder.syncedAt);

  const again = async () => {
    setBusy('again');
    try {
      const next = clone ? await api.syncSource(s.id) : await api.checkSource(s.id);
      onChanged(next);
      if (next.state === 'failed') toast({ message: `“${next.name}”: ${next.note ?? 'it needs a look.'}`, tone: 'error' });
    } catch (err) {
      toast({ message: `Couldn’t check “${s.name}”. ${(err as Error).message}`, tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy('remove');
    try {
      await api.removeSource(s.id);
      onRemoved();
      toast({ message: `Removed “${s.name}”.` });
    } catch (err) {
      setBusy(null);
      toast({ message: `Couldn’t remove “${s.name}”. ${(err as Error).message}`, tone: 'error' });
    }
  };

  const status =
    s.state === 'syncing' ? (
      <span className="context-status is-syncing">
        <Loader2 size={13} className="spin" aria-hidden />
        {s.note ?? 'Working…'}
      </span>
    ) : s.state === 'failed' ? (
      <span className="context-status is-failed">
        <CircleAlert size={13} aria-hidden />
        {s.note ?? 'Something went wrong.'}
      </span>
    ) : (
      <span className="context-status">
        {s.note}
        {clone && s.kind === 'folder' && s.folder.syncedAt ? ` · updated ${ago(s.folder.syncedAt)}` : s.checkedAt ? ` · checked ${ago(s.checkedAt)}` : ''}
      </span>
    );

  const forget =
    s.kind === 'folder'
      ? clone
        ? 'Mewby’s copy of the repository is deleted. The repository itself isn’t touched.'
        : 'The folder stays where it is, untouched.'
      : 'Mewby forgets how to reach it.';

  return (
    <li className={`context-row${s.state === 'failed' ? ' is-failed' : ''}${fresh ? ' is-fresh' : ''}`}>
      <span className={`context-icon is-${s.kind}`}>
        <SourceIcon source={s} />
      </span>
      <div className="context-text">
        <span className="context-name">{s.name}</span>
        <span className="context-detail" title={s.kind === 'folder' ? s.folder.path : undefined}>
          {sourceDetail(s)}
          {s.kind === 'folder' && s.folder.repo && !clone && <span className="context-path"> · {shortPath(s.folder.path)}</span>}
          {clone && s.folder.syncedAt && <span className="context-path"> · cloned by Mewby</span>}
        </span>
        {status}
      </div>
      {asking ? (
        <div className="context-ask" role="group" aria-label={`Remove “${s.name}”?`}>
          <span>
            Remove it? <span className="context-ask-why">{forget}</span>
          </span>
          <button type="button" className="btn btn-small btn-danger" disabled={busy === 'remove'} onClick={() => void remove()}>
            Remove
          </button>
          <button type="button" className="btn btn-small btn-quiet" autoFocus onClick={() => setAsking(false)}>
            Keep
          </button>
        </div>
      ) : (
        <div className="context-actions">
          {failedClone ? (
            <button type="button" className="btn btn-small btn-secondary" disabled={!!busy} onClick={() => void again()}>
              {busy === 'again' ? <Loader2 size={14} className="spin" aria-hidden /> : <RefreshCw size={14} aria-hidden />}
              Try again
            </button>
          ) : (
            <button
              type="button"
              className="icon-btn"
              aria-label={clone ? `Update “${s.name}”` : `Check “${s.name}” again`}
              data-tip={clone ? `Update from ${s.kind === 'folder' && s.folder.repo ? hostName(s.folder.repo.host) : 'its server'}` : 'Check again'}
              disabled={!!busy || s.state === 'syncing'}
              onClick={() => void again()}
            >
              {busy === 'again' ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />}
            </button>
          )}
          <button type="button" className="icon-btn" aria-label={`Edit “${s.name}”`} data-tip="Edit" disabled={s.state === 'syncing'} onClick={onEdit}>
            <Pencil size={15} />
          </button>
          <button type="button" className="icon-btn is-danger-hover" aria-label={`Remove “${s.name}”`} data-tip="Remove" onClick={() => setAsking(true)}>
            <Trash2 size={15} />
          </button>
        </div>
      )}
    </li>
  );
}

/** A segmented choice, as on the Habits page. */
function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (e: KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const j = (i + step + options.length) % options.length;
    onChange(options[j].value);
    refs.current[j]?.focus();
  };
  return (
    <div className="context-seg" role="radiogroup" aria-label={label}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => void (refs.current[i] = el)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          className="context-seg-opt"
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => move(e, i)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Row({ label, htmlFor, children, hint }: { label: string; htmlFor?: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="context-form-row">
      <label className="context-form-label" htmlFor={htmlFor}>
        {label}
      </label>
      <div className="context-form-control">
        {children}
        {hint && <p className="context-form-hint">{hint}</p>}
      </div>
    </div>
  );
}

const SAVED = 'Saved. Leave empty to keep it.';

/**
 * Adding a source, or changing one (`source`). A folder is picked on this Mac or a repository cloned; an AWS
 * account signs in with a profile or an access key; MongoDB with a connection string.
 */
function SourceForm({
  kind,
  source,
  tools,
  sources,
  onDone,
  onCancel,
}: {
  kind: SourceKind;
  source?: Source;
  tools: ContextTools | null;
  sources: Source[];
  onDone: (s: Source) => void;
  onCancel: () => void;
}) {
  const editing = !!source;
  const aws = source?.kind === 'aws' ? source.aws : null;
  const mongo = source?.kind === 'mongo' ? source.mongo : null;
  const [mode, setMode] = useState<'here' | 'clone'>('here');
  const [name, setName] = useState(source?.name ?? '');
  const [path, setPath] = useState('');
  const [url, setUrl] = useState('');
  const [branch, setBranch] = useState('');
  const [auth, setAuth] = useState<'profile' | 'keys'>(aws?.auth ?? 'profile');
  const [profile, setProfile] = useState(aws?.profile ?? '');
  const [region, setRegion] = useState(aws?.region ?? '');
  const [keyId, setKeyId] = useState('');
  const [secret, setSecret] = useState('');
  const [token, setToken] = useState('');
  const [uri, setUri] = useState('');
  const [database, setDatabase] = useState(mongo?.database ?? '');
  const [profiles, setProfiles] = useState<AwsProfile[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    first.current?.focus({ preventScroll: true });
  }, [mode]);
  useEffect(() => {
    if (kind !== 'aws') return;
    api.awsProfiles().then(
      (list) => {
        setProfiles(list);
        if (!editing && list.length) {
          setProfile((p) => p || list[0].name);
          setRegion((r) => r || list[0].region || 'us-east-1');
        }
      },
      () => setProfiles([]),
    );
  }, [kind, editing]);
  useEffect(() => {
    if (kind === 'aws' && !editing && !region && profiles && !profiles.length) setRegion('us-east-1');
  }, [kind, editing, region, profiles]);

  const run = async (what: string, job: () => Promise<Source>) => {
    setBusy(what);
    setError(null);
    try {
      onDone(await job());
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  };

  const addFolder = (folderPath: string, folderName?: string) => run('folder', () => api.addSource({ kind: 'folder', path: folderPath, ...(folderName ? { name: folderName } : {}) }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const named = name.trim() ? { name: name.trim() } : {};
    if (editing && source) {
      if (source.kind === 'folder') return void run('save', () => api.updateSource(source.id, { name: name.trim() }));
      if (source.kind === 'aws')
        return void run('save', () =>
          api.updateSource(source.id, {
            name: name.trim(),
            region: region.trim(),
            auth,
            ...(auth === 'profile' ? { profile } : { ...(keyId.trim() ? { accessKeyId: keyId.trim() } : {}), ...(secret ? { secretAccessKey: secret } : {}), ...(token ? { sessionToken: token } : {}) }),
          }),
        );
      return void run('save', () => api.updateSource(source.id, { name: name.trim(), database: database.trim(), ...(uri.trim() ? { uri: uri.trim() } : {}) }));
    }
    if (kind === 'folder') {
      if (mode === 'here') return void addFolder(path.trim(), name.trim() || undefined);
      return void run('clone', () => api.addSource({ kind: 'repo', url: url.trim(), ...(branch.trim() ? { branch: branch.trim() } : {}), ...named }));
    }
    if (kind === 'aws')
      return void run('aws', () =>
        api.addSource(
          auth === 'profile'
            ? { kind: 'aws', auth: 'profile', profile, region: region.trim(), ...named }
            : { kind: 'aws', auth: 'keys', accessKeyId: keyId.trim(), secretAccessKey: secret.trim(), ...(token.trim() ? { sessionToken: token.trim() } : {}), region: region.trim(), ...named },
        ),
      );
    void run('mongo', () => api.addSource({ kind: 'mongo', uri: uri.trim(), ...(database.trim() ? { database: database.trim() } : {}), ...named }));
  };

  const choose = async () => {
    setError(null);
    setBusy('choose');
    try {
      const picked = await api.chooseFolder();
      if (picked) setPath(picked);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const missing =
    kind === 'aws' && tools && !tools.aws
      ? 'AWS accounts need the AWS CLI on this Mac. Install it with “brew install awscli”, then come back.'
      : kind === 'mongo' && tools && !tools.mongosh
        ? 'MongoDB needs mongosh on this Mac. Install it with “brew install mongosh”, then come back.'
        : kind === 'folder' && mode === 'clone' && tools && !tools.git
          ? 'Cloning needs git. Install Apple’s command line tools (xcode-select --install), then come back.'
          : null;

  const title = editing ? `Edit “${source!.name}”` : kind === 'folder' ? 'Add a folder or repository' : kind === 'aws' ? 'Add an AWS account' : 'Add a MongoDB database';
  const verb = editing ? 'Save' : kind === 'folder' && mode === 'clone' ? 'Clone' : 'Add';
  const working = busy && busy !== 'choose' ? (busy === 'clone' ? 'Starting…' : 'Checking…') : null;
  const id = (k: string) => `ctx-${source?.id ?? 'new'}-${k}`;

  return (
    <form
      className={`context-form${busy && busy !== 'choose' ? ' is-busy' : ''}`}
      onSubmit={submit}
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onCancel();
        }
      }}
    >
      <h3 className="context-form-title">{title}</h3>

      {kind === 'folder' && !editing && (
        <Row label="From">
          <Choice
            label="Where it comes from"
            value={mode}
            onChange={(m) => {
              setMode(m);
              setError(null);
            }}
            options={[
              { value: 'here', label: 'On this Mac' },
              { value: 'clone', label: 'Clone a repository' },
            ]}
          />
        </Row>
      )}

      {kind === 'folder' && !editing && mode === 'here' && (
        <>
          <Row label="Folder" htmlFor={id('path')} hint="A repository you’ve cloned, or any folder of your work. Claude can read every file in it, except ignored ones and those that usually hold secrets.">
            <div className="context-inline">
              <input
                ref={first}
                id={id('path')}
                className="field"
                placeholder="~/code/my-repo"
                value={path}
                onChange={(e) => setPath(e.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
              <button type="button" className="btn btn-secondary" disabled={!!busy} onClick={() => void choose()}>
                {busy === 'choose' ? <Loader2 size={15} className="spin" aria-hidden /> : <FolderOpen size={15} aria-hidden />}
                Choose…
              </button>
            </div>
          </Row>
        </>
      )}

      {kind === 'folder' && !editing && mode === 'clone' && (
        <>
          <Row
            label="Address"
            htmlFor={id('url')}
            hint="The clone address from Bitbucket (Clone, then SSH), GitHub or GitLab. Mewby clones it with your SSH key into its own folder, and can update it later."
          >
            <input
              ref={first}
              id={id('url')}
              className="field"
              placeholder="git@bitbucket.org:team/repo.git"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </Row>
          <Row label="Branch" htmlFor={id('branch')}>
            <input id={id('branch')} className="field context-short" placeholder="Its main branch" value={branch} onChange={(e) => setBranch(e.target.value)} autoComplete="off" spellCheck={false} />
          </Row>
        </>
      )}

      {kind === 'aws' && (
        <>
          <Row label="Sign in with">
            <Choice
              label="How Mewby signs in to AWS"
              value={auth}
              onChange={setAuth}
              options={[
                { value: 'profile', label: 'A profile on this Mac' },
                { value: 'keys', label: 'An access key' },
              ]}
            />
          </Row>
          {auth === 'profile' ? (
            <Row
              label="Profile"
              htmlFor={id('profile')}
              hint={
                profiles && !profiles.length
                  ? 'There are no profiles in ~/.aws yet. Run “aws configure” (or “aws configure sso”) in Terminal, or use an access key.'
                  : 'Its keys stay in ~/.aws: Mewby keeps only the profile’s name. For SSO profiles, sign in with “aws sso login” first.'
              }
            >
              <select
                id={id('profile')}
                className="field context-short"
                value={profile}
                disabled={!profiles?.length}
                onChange={(e) => {
                  setProfile(e.target.value);
                  const p = profiles?.find((x) => x.name === e.target.value);
                  if (p?.region) setRegion(p.region);
                }}
              >
                {!profiles && <option value="">Loading…</option>}
                {profiles?.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                    {p.sso ? ' (SSO)' : ''}
                  </option>
                ))}
              </select>
            </Row>
          ) : (
            <>
              <Row label="Access key ID" htmlFor={id('key')}>
                <input
                  ref={first}
                  id={id('key')}
                  className="field context-mono"
                  placeholder={aws?.auth === 'keys' ? `${aws.keyHint ?? ''} · leave empty to keep it` : 'AKIA…'}
                  value={keyId}
                  onChange={(e) => setKeyId(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                />
              </Row>
              <Row label="Secret key" htmlFor={id('secret')}>
                <input
                  id={id('secret')}
                  type="password"
                  className="field context-mono"
                  placeholder={aws?.auth === 'keys' ? SAVED : ''}
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  autoComplete="new-password"
                />
              </Row>
              <Row label="Session token" htmlFor={id('token')} hint="Only for a temporary key (ASIA…). Use a key with read-only access (such as the ReadOnlyAccess policy) for peace of mind.">
                <input id={id('token')} type="password" className="field context-mono" placeholder="Optional" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="new-password" />
              </Row>
            </>
          )}
          <Row label="Region" htmlFor={id('region')}>
            <input id={id('region')} className="field context-short" placeholder="us-east-1" value={region} onChange={(e) => setRegion(e.target.value)} autoComplete="off" spellCheck={false} />
          </Row>
        </>
      )}

      {kind === 'mongo' && (
        <>
          <Row label="Connection" htmlFor={id('uri')} hint="The connection string, with its user and password. A user that can only read is best. Mewby keeps it on this Mac; Claude never sees it.">
            <input
              ref={first}
              id={id('uri')}
              type="password"
              className="field context-mono"
              placeholder={editing ? SAVED : 'mongodb+srv://reader:…@cluster0.example.mongodb.net'}
              value={uri}
              onChange={(e) => setUri(e.target.value)}
              autoComplete="new-password"
              spellCheck={false}
            />
          </Row>
          <Row label="Database" htmlFor={id('db')}>
            <input id={id('db')} className="field context-short" placeholder="The one in the connection string" value={database} onChange={(e) => setDatabase(e.target.value)} autoComplete="off" spellCheck={false} />
          </Row>
        </>
      )}

      <Row label="Name" htmlFor={id('name')} hint={editing ? undefined : 'How you and Claude call it. Optional: Mewby names it for you.'}>
        <input
          ref={editing && kind === 'folder' ? first : undefined}
          id={id('name')}
          className="field context-short"
          placeholder={kind === 'aws' ? 'QA account' : kind === 'mongo' ? 'Orders database' : 'Its folder’s name'}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoComplete="off"
        />
      </Row>

      {missing && <p className="context-form-error">{missing}</p>}
      {error && (
        <p className="context-form-error" role="alert">
          {error}
        </p>
      )}

      <div className="context-form-foot">
        <button type="submit" className="btn btn-primary" disabled={!!busy || !!missing}>
          {working ? <Loader2 size={15} className="spin" aria-hidden /> : null}
          {working ?? verb}
        </button>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>

      {kind === 'folder' && !editing && mode === 'here' && <FoundRepos sources={sources} busy={!!busy} onPick={(r) => void addFolder(r.path)} />}
    </form>
  );
}

const FOUND_SHOWN = 8;

/** Repositories already on this Mac, the most recently used first: one click adds one. */
function FoundRepos({ sources, busy, onPick }: { sources: Source[]; busy: boolean; onPick: (r: FoundRepo) => void }) {
  const [found, setFound] = useState<FoundRepo[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  useEffect(() => {
    api.foundRepos().then(setFound, (err: Error) => {
      setFound([]);
      setProblem(err.message);
    });
  }, []);
  const have = useMemo(() => new Set(sources.flatMap((s) => (s.kind === 'folder' ? [s.folder.path] : []))), [sources]);
  const query = q.trim().toLowerCase();
  const matching = (found ?? []).filter((r) => !query || `${r.name} ${r.repo?.slug ?? ''} ${r.path}`.toLowerCase().includes(query));
  const shown = all || query ? matching.slice(0, 200) : matching.slice(0, FOUND_SHOWN);

  return (
    <section className="context-found" aria-labelledby="ctx-found">
      <div className="context-found-head">
        <h4 id="ctx-found">Repositories on this Mac</h4>
        {!!found && found.length > FOUND_SHOWN && (
          <label className="context-found-search">
            <Search size={14} aria-hidden />
            <input placeholder="Find one" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a repository" />
          </label>
        )}
      </div>
      {found === null ? (
        <p className="context-found-note">
          <Loader2 size={13} className="spin" aria-hidden /> Looking in your Desktop, Documents and code folders…
        </p>
      ) : !matching.length ? (
        <p className="context-found-note">{problem ?? (query ? `None match “${q.trim()}”.` : 'None found in the usual places. Choose a folder above instead.')}</p>
      ) : (
        <ul className="context-found-list">
          {shown.map((r) => {
            const added = have.has(r.path);
            return (
              <li key={r.path}>
                <button type="button" className="context-found-row" disabled={added || busy} onClick={() => onPick(r)}>
                  <FolderGit2 size={16} className="context-found-icon" aria-hidden />
                  <span className="context-found-text">
                    <span className="context-found-name">
                      {r.name}
                      {r.repo && (
                        <span className="context-found-meta">
                          {' '}
                          · {hostName(r.repo.host)} {r.repo.slug}
                          {r.repo.branch ? ` · ${r.repo.branch}` : ''}
                        </span>
                      )}
                    </span>
                    <span className="context-found-path">{shortPath(r.path)}</span>
                  </span>
                  <span className={`context-found-add${added ? ' is-added' : ''}`}>
                    {added ? (
                      <>
                        <Check size={13} aria-hidden /> Added
                      </>
                    ) : (
                      'Add'
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!all && !query && matching.length > FOUND_SHOWN && (
        <button type="button" className="context-found-more" onClick={() => setAll(true)}>
          Show all {matching.length}
        </button>
      )}
    </section>
  );
}

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ChevronDown, File, FileArchive, Folder, Home, MoreHorizontal, Pin, Trash2 } from 'lucide-react';
import { ServerContentBlock, bytesToString, http, httpErrorToHuman, toast, useCurrentServerRequired, usePanelNavigate, useServerResources } from '@pterodactyl/sdk';

type Entry = { name: string; size: number; is_file: boolean; mode_bits: string; mimetype: string; modified_at: string };
type Ask = { title: string; text?: string; value?: string; action: string; danger?: boolean; check?: string; run: (value: string, checked: boolean) => Promise<unknown> };

const TRASH = '.trash';
const join = (...parts: string[]) => '/' + parts.join('/').split('/').filter(Boolean).join('/');
const ARCHIVE = /\.(zip|jar|tar|gz|tgz|bz2|xz|rar|7z)$/i;
const ago = (date: string) => {
    const s = (Date.now() - Date.parse(date)) / 1000;
    const [n, unit] = s < 3600 ? [s / 60, 'min'] : s < 86400 ? [s / 3600, 'hour'] : [s / 86400, 'day'];
    return `${Math.max(1, Math.round(n))} ${unit}${Math.round(n) > 1 ? 's' : ''} ago`;
};

function Menu({ label, className = 'ph-tool px-3', children }: { label: ReactNode; className?: string; children: ReactNode }) {
    const ref = useRef<HTMLDetailsElement>(null);
    return (
        <details ref={ref} className='ph-menu' onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && (ref.current!.open = false)}>
            <summary className={className}>{label}</summary>
            <div onClick={() => (ref.current!.open = false)}>{children}</div>
        </details>
    );
}

export default function Files() {
    const server: any = useCurrentServerRequired();
    const a = server.attributes ?? server;
    const api = `/api/client/servers/${a.uuid}/files`;
    const navigate = usePanelNavigate();
    const usage: any = (useServerResources(a.uuid).data as any)?.attributes;
    const readHash = () => join(decodeURIComponent(window.location.hash.slice(1)));
    const [dir, setDir] = useState(readHash);
    const [items, setItems] = useState<Entry[] | null>(null);
    const [picked, setPicked] = useState<string[]>([]);
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState<'name' | 'size' | 'date'>('name');
    const [ask, setAsk] = useState<Ask | null>(null);
    const [sftp, setSftp] = useState(false);
    const [busy, setBusy] = useState('');
    const pinKey = `ph-pins-${a.uuid}`;
    const [pins, setPins] = useState<string[]>(() => {
        try { return JSON.parse(localStorage.getItem(pinKey) ?? '[]'); } catch { return []; }
    });
    const upload = useRef<HTMLInputElement>(null);

    const load = useCallback(async () => {
        try {
            const { data } = await http.get(`${api}/list`, { params: { directory: dir } });
            setItems(data.data.map((f: any) => f.attributes));
        } catch (e) {
            setItems([]);
            toast.error(httpErrorToHuman(e));
        }
    }, [api, dir]);

    useEffect(() => { setItems(null); setPicked([]); void load(); }, [load]);
    useEffect(() => {
        const moved = () => setDir(readHash());
        window.addEventListener('hashchange', moved);
        window.addEventListener('popstate', moved);
        return () => { window.removeEventListener('hashchange', moved); window.removeEventListener('popstate', moved); };
    }, []);

    const go = (path: string) => { setQuery(''); window.location.hash = path.split('/').map(encodeURIComponent).join('/'); };
    const edit = (name: string) => void navigate({ to: '/server/$id/files/edit' as any, params: { id: a.identifier } as any, hash: join(dir, name) } as any);

    /** Runs one action, shows what is happening, then reads the folder again. */
    const run = async (label: string, work: () => Promise<unknown>) => {
        setBusy(label);
        try { await work(); setPicked([]); } catch (e) { toast.error(httpErrorToHuman(e)); }
        setBusy('');
        await load();
    };

    const openLink = async (path: string) => {
        const { data } = await http.get(`${api}/download`, { params: { file: path } });
        window.location.assign(data.attributes.url);
    };
    const compress = async (names: string[], download: boolean) => {
        const { data } = await http.post(`${api}/compress`, { root: dir, files: names });
        if (download) await openLink(join(dir, data.attributes.name));
    };
    const download = (names: string[]) => {
        const single = names.length === 1 && items?.find((i) => i.name === names[0])?.is_file;
        void run('Preparing download…', () => (single ? openLink(join(dir, names[0]!)) : compress(names, true)));
    };
    const trash = async (names: string[]) => {
        await http.post(`${api}/create-folder`, { root: '/', name: TRASH }).catch(() => undefined);
        const stamp = Date.now().toString(36);
        await http.put(`${api}/rename`, { root: '/', files: names.map((n) => ({ from: join(dir, n).slice(1), to: `${TRASH}/${stamp}-${n}` })) });
    };
    const remove = (names: string[]) => {
        const inTrash = dir.startsWith(`/${TRASH}`);
        setAsk({
            title: `Delete ${names.length} item${names.length > 1 ? 's' : ''}?`,
            text: inTrash ? 'They are removed for good.' : `They move to the Trash folder. ${names.join(', ')}`,
            check: inTrash ? undefined : 'Delete permanently',
            action: 'Delete',
            danger: true,
            run: (_, forever) => (inTrash || forever ? http.post(`${api}/delete`, { root: dir, files: names }) : trash(names)),
        });
    };
    const move = (names: string[]) =>
        setAsk({
            title: 'Move to folder', value: dir, action: 'Move',
            run: (to) => http.put(`${api}/rename`, { root: '/', files: names.map((n) => ({ from: join(dir, n).slice(1), to: join(to, n).slice(1) })) }),
        });
    const copy = (names: string[]) =>
        run('Copying…', async () => {
            for (const n of names) await http.post(`${api}/copy`, { location: join(dir, n) });
        });
    const pin = (path: string) => {
        const next = pins.includes(path) ? pins.filter((p) => p !== path) : [...pins, path];
        setPins(next);
        try { localStorage.setItem(pinKey, JSON.stringify(next)); } catch { /* preference only */ }
    };

    const create = (title: string, work: (name: string) => Promise<unknown>, value = '') => setAsk({ title, value, action: 'Create', run: work });
    const deleteAll = () =>
        setAsk({
            title: 'Delete all files', danger: true, action: 'Delete all files',
            text: 'This permanently wipes the server, including the Trash. The server is killed first.',
            run: async () => {
                await http.post(`/api/client/servers/${a.uuid}/power`, { signal: 'kill' }).catch(() => undefined);
                const { data } = await http.get(`${api}/list`, { params: { directory: '/' } });
                const all = data.data.map((f: any) => f.attributes.name);
                if (all.length) await http.post(`${api}/delete`, { root: '/', files: all });
            },
        });
    const downloadAll = () => items?.length && download(items.filter((i) => i.name !== TRASH).map((i) => i.name));

    const send = (files: FileList | null) =>
        files?.length &&
        run('Uploading…', async () => {
            for (const file of Array.from(files)) {
                const { data } = await http.get(`${api}/upload`);
                const body = new FormData();
                body.append('files', file);
                await http.post(data.attributes.url, body, {
                    params: { directory: dir },
                    onUploadProgress: (p: any) => setBusy(`Uploading ${file.name} ${Math.round((p.loaded / (p.total || 1)) * 100)}%`),
                });
            }
            toast.success('Upload complete');
        });

    const shown = (items ?? [])
        .filter((i) => i.name !== TRASH && i.name.toLowerCase().includes(query.toLowerCase()))
        .sort(
            (x, y) =>
                Number(pins.includes(join(dir, y.name))) - Number(pins.includes(join(dir, x.name))) ||
                Number(x.is_file) - Number(y.is_file) ||
                (sort === 'size' ? y.size - x.size : sort === 'date' ? Date.parse(y.modified_at) - Date.parse(x.modified_at) : x.name.localeCompare(y.name)),
        );
    const limit = a.limits.disk * 1024 * 1024;
    const used: number = usage?.resources.disk_bytes ?? 0;
    const percent = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
    const sftpUrl = a.sftp_details && `sftp://${a.sftp_details.ip}:${a.sftp_details.port}`;

    const tools = (
        <>
            <button type='button' onClick={downloadAll}>Download all files</button>
            <button type='button' onClick={deleteAll}>Delete all files</button>
        </>
    );

    return (
        <ServerContentBlock title='Files'>
            <div className='ph-box ph-files'>
                <div className='ph-fbar'>
                    <nav className='flex min-w-0 flex-1 flex-wrap items-center gap-1 text-sm' aria-label='Folder'>
                        <button type='button' aria-label='Root folder' className='ph-tool' onClick={() => go('/')}><Home /></button>
                        {dir.split('/').filter(Boolean).map((part, i, all) => (
                            <button key={i} type='button' className='cursor-pointer' onClick={() => go(join(...all.slice(0, i + 1)))}>/ {part}</button>
                        ))}
                    </nav>
                    <div className='ph-storage' title={`${bytesToString(used)} of ${limit ? bytesToString(limit) : 'unlimited'}`}>
                        <strong>Storage</strong>
                        <span><i style={{ width: `${percent}%` }} /></span>
                        <small>{limit ? `${percent}% used` : `${bytesToString(used)} used`}</small>
                    </div>
                    <button type='button' className='ph-tool px-3' onClick={() => setSftp(true)}>SFTP details</button>
                    <Menu label={<>New <ChevronDown /></>}>
                        <button type='button' onClick={() => upload.current?.click()}>Upload file</button>
                        <button type='button' onClick={() => create('New file name', async (name) => { await http.post(`${api}/write`, '', { params: { file: join(dir, name) }, headers: { 'Content-Type': 'text/plain' } }); edit(name); })}>Create file</button>
                        <button type='button' onClick={() => create('New folder name', (name) => http.post(`${api}/create-folder`, { root: dir, name }))}>Create folder</button>
                        <button type='button' onClick={() => create('Download from URL', (url) => http.post(`${api}/pull`, { url, directory: dir }), 'https://')}>Download from URL</button>
                    </Menu>
                    <input ref={upload} type='file' multiple hidden onChange={(e) => { void send(e.target.files); e.target.value = ''; }} />
                </div>
                <div className='ph-fbar'>
                    <input className='ph-input min-w-0 flex-1' aria-label='Search' placeholder='Search this folder…' value={query} onChange={(e) => setQuery(e.target.value)} />
                    <div className='ph-wide-tools'>{tools}</div>
                    <div className='ph-small-tools'><Menu label={<>Tools <ChevronDown /></>}>{tools}</Menu></div>
                </div>
            </div>

            <div className='ph-box ph-files mt-4' onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void send(e.dataTransfer.files); }}>
                <div className='ph-row text-xs font-semibold text-muted-foreground'>
                    <input type='checkbox' aria-label='Select all' checked={shown.length > 0 && picked.length === shown.length} onChange={(e) => setPicked(e.target.checked ? shown.map((i) => i.name) : [])} />
                    <button type='button' className='text-left' onClick={() => setSort('name')}>Name</button>
                    <button type='button' className='ph-col' onClick={() => setSort('size')}>Size</button>
                    <button type='button' className='ph-col' onClick={() => setSort('date')}>Date</button>
                    <span />
                </div>
                {dir !== '/' && (
                    <button type='button' className='ph-row' onClick={() => go(join(...dir.split('/').slice(0, -1)))}>
                        <ArrowLeft /><span className='text-left'>Back</span>
                    </button>
                )}
                {dir === '/' && (
                    <button type='button' className='ph-row' onClick={() => (items?.some((i) => i.name === TRASH) ? go(`/${TRASH}`) : toast.info('The Trash is empty'))}>
                        <Trash2 /><span className='text-left'>Trash</span>
                    </button>
                )}
                {items === null && <p className='p-6 text-center text-sm'>Loading…</p>}
                {items !== null && shown.length === 0 && <p className='p-6 text-center text-sm text-muted-foreground'>{query ? 'Nothing matches.' : 'This folder is empty. Use New to add a file.'}</p>}
                {shown.map((f) => {
                    const path = join(dir, f.name);
                    const Icon = !f.is_file ? Folder : ARCHIVE.test(f.name) ? FileArchive : File;
                    return (
                        <div key={f.name} className='ph-row'>
                            <input type='checkbox' aria-label={`Select ${f.name}`} checked={picked.includes(f.name)} onChange={(e) => setPicked(e.target.checked ? [...picked, f.name] : picked.filter((n) => n !== f.name))} />
                            <button type='button' className='flex min-w-0 cursor-pointer items-center gap-2 text-left' onClick={() => (f.is_file ? (ARCHIVE.test(f.name) ? toast.info('Use the ⋯ menu to unarchive or download') : edit(f.name)) : go(path))}>
                                <Icon className='size-4 flex-none text-muted-foreground' />
                                <span className='truncate'>{f.name}</span>
                                {pins.includes(path) && <Pin className='size-3 flex-none text-primary' />}
                            </button>
                            <span className='ph-col'>{bytesToString(f.size)}</span>
                            <span className='ph-col'>{ago(f.modified_at)}</span>
                            <Menu label={<MoreHorizontal aria-label={`Actions for ${f.name}`} />} className='ph-dots'>
                                <button type='button' onClick={() => pin(path)}>{pins.includes(path) ? 'Unpin' : 'Pin'}</button>
                                <button type='button' onClick={() => setAsk({ title: 'Rename', value: f.name, action: 'Rename', run: (to) => http.put(`${api}/rename`, { root: dir, files: [{ from: f.name, to }] }) })}>Rename</button>
                                <button type='button' onClick={() => move([f.name])}>Move</button>
                                <button type='button' onClick={() => setAsk({ title: 'Permissions', value: f.mode_bits, action: 'Save', run: (mode) => http.post(`${api}/chmod`, { root: dir, files: [{ file: f.name, mode }] }) })}>Permissions</button>
                                {f.is_file && <button type='button' onClick={() => void copy([f.name])}>Duplicate</button>}
                                <button type='button' onClick={() => void run('Compressing…', () => compress([f.name], false))}>Compress</button>
                                {ARCHIVE.test(f.name) && <button type='button' onClick={() => void run('Extracting…', () => http.post(`${api}/decompress`, { root: dir, file: f.name }))}>Unarchive</button>}
                                <button type='button' onClick={() => download([f.name])}>Download</button>
                                <button type='button' onClick={() => remove([f.name])}>Delete</button>
                            </Menu>
                        </div>
                    );
                })}
            </div>

            {(busy || picked.length > 0) && (
                <div className='ph-selbar' role='status'>
                    {busy || (
                        <>
                            <button type='button' onClick={() => setPicked([])}>{picked.length} selected ✕</button>
                            <button type='button' onClick={() => download(picked)}>Download</button>
                            <button type='button' onClick={() => move(picked)}>Move</button>
                            <button type='button' onClick={() => void copy(picked.filter((n) => items?.find((i) => i.name === n)?.is_file))}>Copy</button>
                            <button type='button' onClick={() => void run('Compressing…', () => compress(picked, false))}>Compress</button>
                            <button type='button' className='!bg-destructive text-white' onClick={() => remove(picked)}>Delete</button>
                        </>
                    )}
                </div>
            )}

            {(ask || sftp) && (
                <div className='ph-overlay'>
                    {ask ? (
                        <form
                            className='ph-box ph-dialog'
                            onSubmit={(e: FormEvent<HTMLFormElement>) => {
                                e.preventDefault();
                                const form = new FormData(e.currentTarget);
                                const current = ask;
                                setAsk(null);
                                void run('Working…', () => current.run(String(form.get('value') ?? '').trim(), form.has('check')));
                            }}
                        >
                            <h2 className='text-lg font-bold'>{ask.title}</h2>
                            {ask.text && <p className='text-sm break-words text-muted-foreground'>{ask.text}</p>}
                            {ask.value !== undefined && <input name='value' className='ph-input' aria-label={ask.title} defaultValue={ask.value} required autoFocus />}
                            {ask.check && <label className='flex items-center gap-2 text-sm'><input type='checkbox' name='check' /> {ask.check}</label>}
                            <div className='flex justify-end gap-2'>
                                <button type='button' className='ph-btn !bg-secondary !text-foreground' onClick={() => setAsk(null)}>Cancel</button>
                                <button type='submit' className={`ph-btn ${ask.danger ? '!bg-destructive' : ''}`}>{ask.action}</button>
                            </div>
                        </form>
                    ) : (
                        <div className='ph-box ph-dialog text-sm'>
                            <h2 className='text-lg font-bold'>SFTP details</h2>
                            <p className='break-all'>Server: {sftpUrl}</p>
                            <p className='break-all'>Username: use your panel username, then a dot, then {a.identifier}</p>
                            <p>Password: your panel password</p>
                            <button type='button' className='ph-btn justify-center' onClick={() => setSftp(false)}>Close</button>
                        </div>
                    )}
                </div>
            )}
        </ServerContentBlock>
    );
}

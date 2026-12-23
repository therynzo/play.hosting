import { useEffect, useState, type FormEvent } from 'react';
import { ServerContentBlock, http, httpErrorToHuman, toast, useCurrentServerRequired } from '@pterodactyl/sdk';
import Motd from './Motd';
import { rename } from './RenameDialog';
import { getValue, readProperties, saveProperties } from './properties';

const TABS = ['general', 'config', 'customization', 'startup'];
type Kind = 'switch' | 'number' | 'text' | string[];
const CONFIG: Record<string, [string, string, Kind, string][]> = {
    General: [
        ['white-list', 'Whitelist', 'switch', 'Only listed players can join'],
        ['difficulty', 'Difficulty', ['peaceful', 'easy', 'normal', 'hard'], 'How strong mobs are'],
        ['hardcore', 'Hardcore Mode', 'switch', 'Players cannot respawn'],
        ['gamemode', 'Gamemode', ['survival', 'creative', 'adventure', 'spectator'], 'Default mode for new players'],
        ['online-mode', 'Online Mode', 'switch', 'Check accounts with Mojang. Turning this off lets anyone use any name'],
        ['max-players', 'Max Players', 'number', 'How many can be online'],
    ],
    World: [
        ['level-name', 'World name', 'text', 'Folder of the world'],
        ['level-seed', 'Seed', 'text', 'Used when a new world is made'],
        ['view-distance', 'View distance', 'number', 'Chunks sent to players'],
        ['simulation-distance', 'Simulation distance', 'number', 'Chunks that stay active'],
        ['allow-nether', 'Enable Nether', 'switch', 'Allow nether portals'],
        ['spawn-protection', 'Spawn protection', 'number', 'Radius only operators can build in'],
    ],
    Players: [
        ['pvp', 'PvP', 'switch', 'Players can hurt each other'],
        ['allow-flight', 'Allow flight', 'switch', 'Do not kick flying players'],
        ['enable-command-block', 'Command blocks', 'switch', 'Allow command blocks'],
        ['player-idle-timeout', 'Idle timeout', 'number', 'Minutes before idle players are kicked'],
    ],
    'Resource pack': [
        ['resource-pack', 'Resource pack URL', 'text', 'Direct download link'],
        ['require-resource-pack', 'Require pack', 'switch', 'Players must accept it'],
    ],
};

export default function Settings() {
    const server: any = useCurrentServerRequired();
    const a = server.attributes ?? server;
    const api = `/api/client/servers/${a.uuid}`;
    const hashTab = () => (TABS.includes(window.location.hash.slice(1)) ? window.location.hash.slice(1) : 'general');
    const [tab, setTab] = useState(hashTab);
    const [group, setGroup] = useState('General');
    const [search, setSearch] = useState('');
    const [text, setText] = useState<string | null>(null);
    const [changes, setChanges] = useState<Record<string, string>>({});
    const [startup, setStartup] = useState<any>(null);

    const run = async (work: () => Promise<unknown>, done: string) => {
        try { await work(); toast.success(done); } catch (e) { toast.error(httpErrorToHuman(e)); }
    };
    const restart = () => http.post(`${api}/power`, { signal: 'restart' });
    const loadStartup = () => http.get(`${api}/startup`).then(({ data }) => setStartup(data)).catch((e) => toast.error(httpErrorToHuman(e)));

    useEffect(() => {
        const moved = () => setTab(hashTab());
        window.addEventListener('hashchange', moved);
        return () => window.removeEventListener('hashchange', moved);
    }, []);
    useEffect(() => {
        if (tab === 'config') readProperties(a.uuid).then(setText).catch(() => setText(''));
        if (tab === 'startup') void loadStartup();
    }, [tab, a.uuid]);

    const save = (andRestart: boolean) =>
        run(async () => {
            await saveProperties(a.uuid, changes);
            setText(await readProperties(a.uuid));
            setChanges({});
            if (andRestart) await restart();
        }, andRestart ? 'Saved. Restarting…' : 'Saved. Restart to apply it.');
    const rows = search ? Object.values(CONFIG).flat().filter(([k, n]) => `${k} ${n}`.toLowerCase().includes(search.toLowerCase())) : CONFIG[group]!;
    const images: [string, string][] = Object.entries(startup?.meta?.docker_images ?? {});
    const copy = (value: string) => navigator.clipboard.writeText(value).then(() => toast.success('Copied to clipboard'));

    return (
        <ServerContentBlock title='Settings'>
            <div className='ph-seg mb-4 w-fit max-w-full overflow-x-auto'>
                {TABS.map((t) => <button key={t} type='button' className='capitalize' aria-pressed={tab === t} onClick={() => { window.location.hash = t; setTab(t); }}>{t}</button>)}
            </div>

            {tab === 'general' && (
                <div className='grid items-start gap-4 lg:grid-cols-2'>
                    <form key={a.name} className='ph-box ph-card2' onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void rename(a.uuid, new FormData(e.currentTarget)); }}>
                        <strong>Server details</strong>
                        <label className='ph-label2'>Server name<input name='name' className='ph-input' defaultValue={a.name} required /></label>
                        <label className='ph-label2'>Server description<input name='description' className='ph-input' defaultValue={a.description ?? ''} /></label>
                        <button type='submit' className='ph-btn self-end'>Save</button>
                    </form>
                    <div className='ph-box ph-card2'>
                        <strong>Server setup</strong>
                        <p className='text-sm text-muted-foreground'>Run the install script again. It can overwrite files, so back up first.</p>
                        <button type='button' className='ph-btn self-end' onClick={() => window.confirm('Reinstall this server? Files can be changed or removed.') && run(() => http.post(`${api}/settings/reinstall`), 'Reinstall started')}>Set up again</button>
                    </div>
                    <div className='ph-box ph-card2'>
                        <strong>Debug information</strong>
                        {[['Node', a.node], ['Server ID', a.uuid]].map(([label, value]) => (
                            <div key={label} className='flex items-center justify-between gap-3 text-sm'>
                                {label}
                                <button type='button' className='ph-tool min-w-0 px-2 font-mono text-xs break-all' onClick={() => copy(String(value))}>{value}</button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {tab === 'config' && (
                <div className='ph-box ph-card2'>
                    <div className='flex flex-wrap items-center justify-between gap-2'>
                        <strong>Server configuration</strong>
                        <input className='ph-input' placeholder='Search settings' aria-label='Search settings' value={search} onChange={(e) => setSearch(e.target.value)} />
                    </div>
                    <div className='ph-seg w-fit max-w-full overflow-x-auto'>
                        {Object.keys(CONFIG).map((g) => <button key={g} type='button' aria-pressed={group === g} onClick={() => { setGroup(g); setSearch(''); }}>{g}</button>)}
                    </div>
                    {!text && <p className='text-sm'>{text === null ? 'Loading…' : 'server.properties was not found. Start the server once.'}</p>}
                    {!!text && rows.map(([key, name, kind, about]) => {
                        const value = changes[key] ?? getValue(text, key);
                        const set = (v: string) => setChanges({ ...changes, [key]: v });
                        return (
                            <label key={key} className='ph-setting'>
                                <span className='min-w-0'>
                                    <strong>{name}</strong> <code>{key}</code>
                                    <span className='block text-xs text-muted-foreground'>{about}</span>
                                </span>
                                {kind === 'switch' ? (
                                    <input type='checkbox' role='switch' className='ph-toggle' checked={value === 'true'} onChange={(e) => set(String(e.target.checked))} />
                                ) : Array.isArray(kind) ? (
                                    <select className='ph-input' value={value} onChange={(e) => set(e.target.value)}>{kind.map((o) => <option key={o}>{o}</option>)}</select>
                                ) : (
                                    <input className='ph-input' type={kind} value={value} onChange={(e) => set(e.target.value)} />
                                )}
                            </label>
                        );
                    })}
                    <div className='flex flex-wrap justify-end gap-2'>
                        <button type='button' className='ph-btn mr-auto !bg-secondary !text-foreground' disabled={!Object.keys(changes).length} onClick={() => setChanges({})}>Discard</button>
                        <button type='button' className='ph-btn !bg-secondary !text-foreground' disabled={!Object.keys(changes).length} onClick={() => save(true)}>Save and restart</button>
                        <button type='button' className='ph-btn' disabled={!Object.keys(changes).length} onClick={() => save(false)}>Save</button>
                    </div>
                </div>
            )}

            {tab === 'customization' && <div className='flex flex-col gap-4'><Motd uuid={a.uuid} restart={restart} /></div>}

            {tab === 'startup' && startup && (
                <div className='ph-box ph-card2'>
                    <strong>Launch configuration</strong>
                    <button type='button' className='ph-input !h-auto py-2 text-left font-mono text-xs break-all' title='Copy' onClick={() => copy(startup.meta.startup_command)}>{startup.meta.startup_command}</button>
                    {images.length > 1 && (
                        <label className='ph-setting'>
                            <strong>Java runtime</strong>
                            <select className='ph-input' defaultValue={a.docker_image} onChange={(e) => run(() => http.put(`${api}/settings/docker-image`, { docker_image: e.target.value }), 'Java version saved. Restart to apply it.')}>
                                {images.map(([name, image]) => <option key={image} value={image}>{name}</option>)}
                            </select>
                        </label>
                    )}
                    {startup.data.map(({ attributes: v }: any) => (
                        <label key={v.env_variable} className='ph-setting'>
                            <span><strong>{v.name}</strong><span className='block text-xs text-muted-foreground'>{v.description}</span></span>
                            <input className='ph-input' defaultValue={v.server_value ?? v.default_value} disabled={!v.is_editable} onBlur={(e) => e.target.value !== (v.server_value ?? v.default_value) && run(async () => { await http.put(`${api}/startup/variable`, { key: v.env_variable, value: e.target.value }); await loadStartup(); }, 'Saved')} />
                        </label>
                    ))}
                </div>
            )}
        </ServerContentBlock>
    );
}

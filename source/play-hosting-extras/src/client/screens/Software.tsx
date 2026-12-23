import { useEffect, useState } from 'react';
import { ServerContentBlock, http, useServerResources, useServerStartup } from '@pterodactyl/sdk';
import fabric from '../assets/software/fabric.png';
import forge from '../assets/software/forge.png';
import neoforge from '../assets/software/neoforge.png';
import paper from '../assets/software/paper.png';
import pufferfish from '../assets/software/pufferfish.png';
import purpur from '../assets/software/purpur.png';
import vanilla from '../assets/software/vanilla.png';
import via from '../assets/plugins/viaversion.png';
import { attempt, card, currentSoftware, dialog, field, gold, grey, json, overlay, pull, useServer } from '../server';

const PAPER = 'https://fill.papermc.io/v3/projects/paper/versions';
const PURPUR = 'https://api.purpurmc.org/v2/purpur';
const FABRIC = 'https://meta.fabricmc.net/v2/versions';
const MOJANG = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';

interface Software {
    name: string;
    group: string;
    icon: string;
    about: string;
    /** Absent where the software needs its own installer. */
    url?: (version: string, build: string) => Promise<string>;
    builds?: (version: string) => Promise<string[]>;
}

const SOFTWARE: Software[] = [
    { name: 'NeoForge', group: 'Modded', icon: neoforge, about: 'A modern Forge successor used by many newer mods and modpacks' },
    { name: 'Forge', group: 'Modded', icon: forge, about: 'The established modding platform used by many mods and modpacks' },
    {
        name: 'Fabric', group: 'Modded', icon: fabric, about: 'A lightweight modding platform with a large selection of modern mods',
        url: async (v) => {
            const [loader] = await json<any[]>(`${FABRIC}/loader/${v}`);
            const [installer] = await json<any[]>(`${FABRIC}/installer`);
            if (!loader) throw new Error(`Fabric has no loader for ${v}`);
            return `${FABRIC}/loader/${v}/${loader.loader.version}/${installer.version}/server/jar`;
        },
    },
    {
        name: 'Paper', group: 'Plugin-based', icon: paper, about: 'Fast and stable server software suited for running plugins with many players',
        builds: async (v) => (await json<any[]>(`${PAPER}/${v}/builds`)).map((b) => String(b.id)).sort((a, b) => +b - +a),
        url: async (v, b) => (await json<any>(`${PAPER}/${v}/builds/${b || 'latest'}`)).downloads['server:default'].url,
    },
    {
        name: 'Purpur', group: 'Plugin-based', icon: purpur, about: 'A highly configurable Paper fork with additional gameplay options',
        builds: async (v) => (await json<any>(`${PURPUR}/${v}`)).builds.all.reverse(),
        url: async (v, b) => `${PURPUR}/${v}/${b || 'latest'}/download`,
    },
    { name: 'Pufferfish', group: 'Plugin-based', icon: pufferfish, about: 'A performance-focused Paper derivative designed for larger servers' },
    {
        name: 'Vanilla', group: 'Vanilla', icon: vanilla, about: 'The original Minecraft experience without mods or plugins',
        url: async (v) => {
            const entry = (await json<any>(MOJANG)).versions.find((x: any) => x.id === v);
            return (await json<any>(entry.url)).downloads.server.url;
        },
    },
];

const GROUPS = [
    ['Modded', 'Add new content and gameplay to Minecraft'],
    ['Plugin-based', 'Add server-side plugins to enhance vanilla gameplay'],
    ['Vanilla', 'Play Minecraft without any mods or plugins'],
];

const geyser = (project: string) => `https://download.geysermc.org/v2/projects/${project}/versions/latest/builds/latest/downloads/spigot`;

function Option({ title, text, checked, set }: { title: string; text: string; checked: boolean; set: (on: boolean) => void }) {
    return (
        <label className={`${card} phe:flex phe:cursor-pointer phe:items-center phe:justify-between phe:gap-3`}>
            <span>
                <strong className='phe:block phe:text-sm'>{title}</strong>
                <span className='phe:text-sm phe:text-muted-foreground'>{text}</span>
            </span>
            <input type='checkbox' className='phe:size-5' checked={checked} onChange={(e) => set(e.target.checked)} />
        </label>
    );
}

export default function SoftwarePage() {
    const server = useServer();
    const startup: any = useServerStartup(server.identifier).data;
    const state = (useServerResources(server.uuid).data as any)?.attributes?.current_state;
    const [versions, setVersions] = useState<string[]>([]);
    const [open, setOpen] = useState<Software | null>(null);
    const [confirm, setConfirm] = useState(false);
    const [version, setVersion] = useState('');
    const [builds, setBuilds] = useState<string[]>([]);
    const [build, setBuild] = useState('');
    const [bedrock, setBedrock] = useState(false);
    const [viaOn, setViaOn] = useState(false);
    const [wipe, setWipe] = useState(false);
    const [busy, setBusy] = useState(false);
    const [current, setCurrent] = useState<Awaited<ReturnType<typeof currentSoftware>>>(null);
    const jar: string =
        (startup?.data ?? []).map((x: any) => x.attributes ?? x).find((x: any) => x.env_variable === 'SERVER_JARFILE')?.server_value || 'server.jar';
    const plugins = open?.group === 'Plugin-based';
    const api = `/api/client/servers/${server.uuid}`;

    useEffect(() => void currentSoftware(server.uuid).then(setCurrent), [server.uuid]);
    useEffect(() => {
        json<any>(MOJANG)
            .then((m) => setVersions(m.versions.filter((x: any) => x.type === 'release').map((x: any) => x.id)))
            .catch(() => setVersions([]));
    }, []);
    useEffect(() => {
        setBuilds([]);
        setBuild('');
        if (confirm && open?.builds) open.builds(version).then(setBuilds).catch(() => setBuilds([]));
    }, [confirm, open, version]);

    const choose = (software: Software) => {
        setOpen(software);
        setVersion(versions[0] ?? '');
        setBedrock(false);
        setViaOn(false);
        setWipe(false);
    };

    const install = async () => {
        const software = open!;
        setBusy(true);
        await attempt(async () => {
            // Download under a temporary name first, so a failed download changes nothing.
            const url = await software.url!(version, build);
            await pull(server.uuid, url, '/', '.play-new.jar');
            const { data } = await http.get(`${api}/files/list`, { params: { directory: '/' } });
            const names: string[] = data.data.map((f: any) => f.attributes.name);
            const doomed = wipe ? names.filter((n) => n !== '.play-new.jar') : names.filter((n) => n === jar);
            if (doomed.length) await http.post(`${api}/files/delete`, { root: '/', files: doomed });
            await http.put(`${api}/files/rename`, { root: '/', files: [{ from: '.play-new.jar', to: jar }] });
            const installed = { name: software.name, version, build };
            await http.post(`${api}/files/write`, JSON.stringify(installed), { params: { file: '/.play-software.json' }, headers: { 'Content-Type': 'text/plain' } });
            setCurrent(installed);
            if (plugins && bedrock) {
                await pull(server.uuid, geyser('geyser'), '/plugins', 'Geyser-Spigot.jar');
                await pull(server.uuid, geyser('floodgate'), '/plugins', 'floodgate-spigot.jar');
            }
            if (plugins && viaOn) {
                const [latest] = await json<any[]>('https://api.modrinth.com/v2/project/viaversion/version?loaders=["paper"]');
                await pull(server.uuid, latest.files[0].url, '/plugins', latest.files[0].filename);
            }
        }, `${software.name} ${version} installed`);
        setBusy(false);
        setConfirm(false);
        setOpen(null);
    };

    const icon = SOFTWARE.find((s) => s.name === current?.name)?.icon ?? paper;

    return (
        <ServerContentBlock title='Software'>
            <div className={card}>
                <strong className='phe:text-base'>Find the right software for your server</strong>
                <p className='phe:text-muted-foreground'>Choose a platform, then select the Minecraft version you want to install</p>
            </div>
            <div className={`${card} phe:mt-4 phe:flex phe:items-center phe:gap-4`}>
                <img src={icon} alt='' className='phe:size-12' />
                <div>
                    <p className='phe:text-xs phe:font-semibold phe:text-muted-foreground'>CURRENT SOFTWARE</p>
                    <p className='phe:text-lg phe:font-bold'>{current?.name ?? 'Not detected yet'}</p>
                    {current && <p className='phe:text-sm phe:text-muted-foreground'>Minecraft {current.version}{current.build && ` - #${current.build}`}</p>}
                </div>
            </div>
            <div className='phe:mt-6 phe:grid phe:items-start phe:gap-6 phe:lg:grid-cols-3'>
                {GROUPS.map(([group, text]) => (
                    <section key={group} className='phe:flex phe:flex-col phe:gap-4'>
                        <div>
                            <h2 className='phe:text-base phe:font-bold'>{group}</h2>
                            <p className='phe:text-sm phe:text-muted-foreground'>{text}</p>
                        </div>
                        {SOFTWARE.filter((s) => s.group === group).map((s) => (
                            <div key={s.name} className={`${card} ${open?.name === s.name ? 'phe:border-primary' : ''}`}>
                                <button type='button' disabled={!s.url} onClick={() => choose(s)} className='phe:flex phe:min-h-20 phe:w-full phe:cursor-pointer phe:items-center phe:gap-4 phe:text-left phe:disabled:cursor-default phe:disabled:opacity-50'>
                                    <img src={s.icon} alt='' className='phe:size-12' />
                                    <span>
                                        <strong className='phe:block phe:text-base'>{s.name}{current?.name === s.name && <em className='phe:ml-2 phe:text-xs phe:not-italic phe:text-primary'>INSTALLED</em>}</strong>
                                        <span className='phe:text-sm phe:text-muted-foreground'>{s.url ? s.about : `${s.about} (not installable here yet)`}</span>
                                    </span>
                                </button>
                                {open?.name === s.name && (
                                    <div className='phe:mt-3 phe:flex phe:flex-col phe:gap-3 phe:border-t phe:border-border phe:pt-3'>
                                        <label className='phe:text-sm phe:font-semibold'>
                                            Minecraft version
                                            <select className={`${field} phe:mt-1 phe:w-full`} value={version} onChange={(e) => setVersion(e.target.value)}>
                                                {versions.map((v) => <option key={v}>{v}</option>)}
                                            </select>
                                        </label>
                                        <button type='button' className={gold} disabled={!version} onClick={() => setConfirm(true)}>Continue</button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </section>
                ))}
            </div>
            {confirm && open && (
                <div className={overlay}>
                    <div role='dialog' aria-modal='true' aria-label={`Install ${open.name} ${version}`} className={dialog}>
                        <h2 className='phe:text-xl phe:font-bold'>Install {open.name} {version}</h2>
                        {open.builds && (
                            <label className='phe:text-sm'>
                                You can select a specific {open.name} build below:
                                <select className={`${field} phe:mt-1 phe:w-full`} value={build} onChange={(e) => setBuild(e.target.value)}>
                                    <option value=''>Latest</option>
                                    {builds.map((b) => <option key={b} value={b}>#{b}</option>)}
                                </select>
                            </label>
                        )}
                        {plugins && (
                            <>
                                <Option title='Enable Bedrock crossplay?' text='Adds the Geyser and Floodgate plugins' checked={bedrock} set={setBedrock} />
                                <div className='phe:flex phe:items-center phe:gap-3'>
                                    <img src={via} alt='' className='phe:size-8' />
                                    <div className='phe:flex-1'><Option title='Install ViaVersion?' text='Lets newer game versions join' checked={viaOn} set={setViaOn} /></div>
                                </div>
                            </>
                        )}
                        <div className={`${card} phe:flex phe:items-center phe:justify-between phe:gap-3`}>
                            <span className='phe:text-sm'>Changing versions can permanently modify your world</span>
                            <button type='button' className={gold} onClick={() => attempt(() => http.post(`${api}/backups`, {}), 'Backup started')}>Create backup</button>
                        </div>
                        <Option title='Delete all files before installing' text='Removes worlds, plugins and settings. This cannot be undone.' checked={wipe} set={setWipe} />
                        {state !== 'offline' && <p className='phe:text-sm phe:text-primary'>Stop the server to install.</p>}
                        <div className='phe:flex phe:justify-end phe:gap-2'>
                            <button type='button' className={grey} disabled={busy} onClick={() => setConfirm(false)}>Cancel</button>
                            <button type='button' className={gold} disabled={busy || state !== 'offline'} onClick={install}>{busy ? 'Installing…' : 'Install'}</button>
                        </div>
                    </div>
                </div>
            )}
        </ServerContentBlock>
    );
}

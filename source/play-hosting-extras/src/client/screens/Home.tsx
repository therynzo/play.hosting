import { useEffect, useState } from 'react';
import { ArrowLeftRight, Clock, Cpu, Database, Globe, MemoryStick, Package, Pencil } from 'lucide-react';
import { SOFTWARE_ICONS } from '../icons';
import LiveConsole from '../LiveConsole';
import QuickSettings from '../QuickSettings';
import { PanelLink, ServerContentBlock, bytesToString, http, useServerResources, useServerWebsocketEvent } from '@pterodactyl/sdk';
import frog from '../assets/lily_heart.png';
import { attempt, card, currentSoftware, field, gold, grey, useServer } from '../server';

export default function Home() {
    const server = useServer();
    const { data } = useServerResources(server.uuid);
    const [live, setLive] = useState<any>(null);
    useServerWebsocketEvent('stats', (raw) => setLive(JSON.parse(raw)));
    const polled: any = (data as any)?.attributes;
    const usage = live ? { current_state: live.state, resources: live } : polled;
    const offline = !usage || usage.current_state === 'offline';
    const [software, setSoftware] = useState<Awaited<ReturnType<typeof currentSoftware>>>(null);
    const [looked, setLooked] = useState(false);
    // Looks again when the server changes state, so a new version shows after a restart.
    useEffect(() => void currentSoftware(server.uuid).then((found) => { setSoftware(found); setLooked(true); }), [server.uuid, usage?.current_state]);
    const icon = software ? SOFTWARE_ICONS[software.name.toLowerCase()] : undefined;
    const STAT_ICONS: Record<string, typeof Cpu> = { RAM: MemoryStick, CPU: Cpu, Storage: Database, Uptime: Clock };
    const signal = (name: string) => attempt(() => http.post(`/api/client/servers/${server.uuid}/power`, { signal: name }), `Sent: ${name}`);
    const power = () => attempt(() => http.post(`/api/client/servers/${server.uuid}/power`, { signal: 'start' }), 'Starting server');
    const mb = (n: number) => (n ? bytesToString(n * 1024 * 1024) : 'unlimited');
    const stats = [
        ['RAM', offline ? 'Offline' : bytesToString(usage.resources.memory_bytes), mb(server.limits.memory)],
        ['CPU', offline ? 'Offline' : `${usage.resources.cpu_absolute.toFixed(0)}%`, server.limits.cpu ? `${server.limits.cpu}%` : 'unlimited'],
        ['Storage', usage ? bytesToString(usage.resources.disk_bytes) : '…', mb(server.limits.disk)],
        ['Uptime', offline ? 'Offline' : `${Math.floor(usage.resources.uptime / 60000)} min`, ''],
    ];

    return (
        <ServerContentBlock title='Home'>
            {looked && !software && (
            <div className={`${card} phe:flex phe:flex-wrap phe:items-center phe:gap-4`}>
                <img src={frog} alt='' className='phe:h-14 phe:w-auto' />
                <div className='phe:min-w-48 phe:flex-1'>
                    <h2 className='phe:text-lg phe:font-bold'>Welcome to your control panel!</h2>
                    <p className='phe:text-sm phe:text-muted-foreground'>Choose your server software, add plugins, then start the server.</p>
                </div>
                <PanelLink destination={{ to: `/server/$id/software` as any, params: { id: server.identifier } as any }} className={`${gold} phe:no-underline`}>
                    Choose software
                </PanelLink>
            </div>
            )}
            <div className='ph-home phe:mt-4 phe:grid phe:items-start phe:gap-4 phe:lg:grid-cols-[24rem_minmax(0,1fr)]'>
                <div className='phe:flex phe:flex-col phe:gap-4'>
                    <div className={`${card} phe:flex phe:items-center phe:gap-4`}>
                        <Globe className='phe:size-7 phe:flex-none phe:text-muted-foreground' aria-hidden />
                        <div className='phe:min-w-0 phe:flex-1'>
                            <p className='phe:text-sm phe:text-muted-foreground'>Connect with</p>
                            <p className='ph-private phe:text-lg phe:font-bold phe:break-all'>{server.address}</p>
                        </div>
                        <PanelLink destination={{ to: `/server/$id/network` as any, params: { id: server.identifier } as any }} aria-label='Edit address'>
                            <Pencil className='phe:size-4' />
                        </PanelLink>
                    </div>
                    <PanelLink destination={{ to: `/server/$id/software` as any, params: { id: server.identifier } as any }} className={`${card} phe:flex phe:items-center phe:gap-4 phe:text-foreground phe:no-underline`}>
                        {icon ? <img src={icon} alt={`${software!.name} logo`} className='phe:size-10 phe:flex-none' /> : <Package className='phe:size-8 phe:flex-none phe:text-muted-foreground' aria-hidden />}
                        <span className='phe:min-w-0 phe:flex-1'>
                            <span className='phe:block phe:text-sm phe:text-muted-foreground'>Software</span>
                            <strong className='phe:text-lg'>{software ? `${software.name} ${software.version}` : looked ? 'Choose software' : '…'}</strong>
                        </span>
                        <ArrowLeftRight className='phe:size-4 phe:flex-none' aria-hidden />
                    </PanelLink>
                </div>
                <div className='phe:flex phe:min-w-0 phe:flex-col phe:gap-4'>
                    <div className='ph-stats phe:grid phe:grid-cols-2 phe:gap-3 phe:xl:grid-cols-4'>
                        {stats.map(([label, value, limit]) => (
                            <div key={label} className={card}>
                                <p className='phe:flex phe:items-center phe:gap-1.5 phe:text-sm phe:text-muted-foreground'>
                                    {(() => { const Glyph = STAT_ICONS[label!]!; return <Glyph className='phe:size-4' aria-hidden />; })()}
                                    {label}
                                </p>
                                <p className='phe:font-bold'>
                                    {value} {limit && <span className='phe:text-xs phe:text-muted-foreground'>/ {limit}</span>}
                                </p>
                            </div>
                        ))}
                    </div>
                    {/* Phones: state and power sit between the numbers and the console. */}
                    <div className='ph-phone-power'>
                        <span className={`${card} phe:!px-3 phe:!py-1.5 phe:text-sm phe:capitalize`}>● {usage?.current_state ?? 'offline'}</span>
                        {offline ? (
                            <button type='button' className={gold} onClick={power}>▶ Start</button>
                        ) : (
                            <span className='phe:flex phe:gap-2'>
                                <button type='button' className={grey} onClick={() => signal('restart')}>↻ Restart</button>
                                <button type='button' className={`${gold} phe:!bg-destructive`} onClick={() => signal('stop')}>■ Stop</button>
                            </span>
                        )}
                    </div>
                    <div className={card}>
                        <div className='phe:mb-3 phe:flex phe:justify-between'>
                            <strong>Console</strong>
                            <PanelLink destination={{ to: '/server/$id', params: { id: server.identifier } }} className='phe:text-sm'>Open console</PanelLink>
                        </div>
                        {offline ? (
                            <div className='phe:flex phe:h-80 phe:flex-col phe:items-center phe:justify-center phe:gap-3 phe:rounded-md phe:bg-black/40'>
                                <strong className='phe:text-lg'>Your server is offline 😴</strong>
                                <span className='phe:text-sm phe:text-muted-foreground'>Start it to view live console output and send commands</span>
                                <button type='button' className={gold} onClick={power}>Start server</button>
                            </div>
                        ) : (
                            <LiveConsole uuid={server.uuid} identifier={server.identifier} />
                        )}
                    </div>
                    <QuickSettings uuid={server.uuid} identifier={server.identifier} />
                </div>
            </div>
        </ServerContentBlock>
    );
}

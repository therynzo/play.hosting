import { useCallback, useEffect, useState } from 'react';
import { ServerContentBlock, http, toast } from '@pterodactyl/sdk';
import heart from '../assets/lily_heart.png';
import { attempt, card, field, gold, grey, useServer } from '../server';

const LISTS = [
    { file: 'whitelist.json', title: 'Whitelist', add: 'whitelist add', remove: 'whitelist remove', button: 'Add to whitelist' },
    { file: 'ops.json', title: 'Operators', add: 'op', remove: 'deop', button: 'Add operator' },
    { file: 'banned-players.json', title: 'Banned players', add: 'ban', remove: 'pardon', button: 'Ban player' },
    { file: 'banned-ips.json', title: 'Banned IPs', add: 'ban-ip', remove: 'pardon-ip', button: 'Ban IP' },
];

export default function Players() {
    const server = useServer();
    const [value, setValue] = useState('');
    const [lists, setLists] = useState<Record<string, string[] | null>>({});

    const refresh = useCallback(async () => {
        const entries = await Promise.all(
            LISTS.map(async ({ file }) => {
                try {
                    const { data } = await http.get(`/api/client/servers/${server.uuid}/files/contents`, { params: { file: `/${file}` }, responseType: 'text' });
                    const parsed = typeof data === 'string' ? JSON.parse(data) : data;
                    return [file, parsed.map((x: any) => x.name ?? x.ip)] as const;
                } catch {
                    return [file, null] as const;
                }
            }),
        );
        setLists(Object.fromEntries(entries));
    }, [server.uuid]);

    useEffect(() => void refresh(), [refresh]);

    const send = async (command: string, target: string) => {
        // Only a player name or an IP address may follow the command.
        if (!/^(\.?[A-Za-z0-9_]{1,16}|[0-9a-fA-F:.]{7,45})$/.test(target)) {
            toast.error('Enter a player name or an IP address.');
            return;
        }
        await attempt(() => http.post(`/api/client/servers/${server.uuid}/command`, { command: `${command} ${target}` }), `Sent: ${command} ${target}`);
        setTimeout(refresh, 1500);
    };

    return (
        <ServerContentBlock title='Players'>
            <div className='phe:mb-3 phe:flex phe:flex-wrap phe:gap-2'>
                <input className={`${field} phe:min-w-0 phe:flex-1`} aria-label='Player name or IP' placeholder='Player name or IP (server must be running)' value={value} onChange={(e) => setValue(e.target.value)} />
                {LISTS.map((l) => (
                    <button key={l.file} type='button' className={grey} onClick={() => send(l.add, value.trim())}>{l.button}</button>
                ))}
                <button type='button' className={gold} onClick={refresh}>Refresh</button>
            </div>
            <div className='phe:grid phe:gap-3 phe:md:grid-cols-2'>
                {LISTS.map((l) => (
                    <div key={l.file} className={card}>
                        <strong>{l.title}</strong>
                        {!lists[l.file]?.length ? (
                            <div className='phe:py-3 phe:text-center phe:text-sm phe:text-muted-foreground'>
                                <img src={heart} alt='' className='phe:mx-auto phe:mb-1 phe:h-10' />
                                {lists[l.file] === null ? `${l.file} is not available yet. Start the server once.` : 'Nobody here yet.'}
                            </div>
                        ) : (
                            lists[l.file]!.map((name) => (
                                <div key={name} className='phe:flex phe:items-center phe:justify-between phe:py-1 phe:text-sm'>
                                    <span className='ph-private'>{name}</span>
                                    <button type='button' className={grey} onClick={() => send(l.remove, name)}>Remove</button>
                                </div>
                            ))
                        )}
                    </div>
                ))}
            </div>
        </ServerContentBlock>
    );
}

import { useEffect, useState } from 'react';
import { PanelLink, http } from '@pterodactyl/sdk';
import { attempt, card, field } from './server';

const CHOICES = [
    ['difficulty', 'Difficulty', ['peaceful', 'easy', 'normal', 'hard']],
    ['gamemode', 'Gamemode', ['survival', 'creative', 'adventure', 'spectator']],
] as const;
const SWITCHES = [
    ['pvp', 'Enable PvP'],
    ['allow-nether', 'Enable Nether'],
    ['white-list', 'Whitelist'],
    ['online-mode', 'Online Mode'],
    ['enable-command-block', 'Enable Command Blocks'],
] as const;

/** Edits single lines of server.properties and leaves the rest of the file as it was. */
export default function QuickSettings({ uuid, identifier }: { uuid: string; identifier: string }) {
    const [text, setText] = useState<string | null>(null);
    const url = `/api/client/servers/${uuid}/files`;
    const read = async () =>
        String((await http.get(`${url}/contents`, { params: { file: '/server.properties' }, responseType: 'text' })).data);

    useEffect(() => void read().then(setText).catch(() => setText(null)), [uuid]);

    if (text === null) return null;

    const value = (key: string) => new RegExp(`^${key}=(.*)$`, 'm').exec(text)?.[1]?.trim();
    const save = (key: string, next: string) =>
        attempt(async () => {
            // Read again so that changes made elsewhere are not overwritten.
            const latest = await read();
            const line = new RegExp(`^${key}=.*$`, 'm');
            const body = line.test(latest) ? latest.replace(line, `${key}=${next}`) : `${latest.trimEnd()}\n${key}=${next}\n`;
            await http.post(`${url}/write`, body, { params: { file: '/server.properties' }, headers: { 'Content-Type': 'text/plain' } });
            setText(body);
        }, 'Saved. Restart the server to apply it.');

    return (
        <div className={card}>
            <div className='phe:flex phe:items-center phe:justify-between'>
                <strong>Quick settings</strong>
                <PanelLink destination={{ to: `/server/$id/files` as any, params: { id: identifier } as any }} className='phe:rounded-full phe:bg-secondary phe:px-3 phe:py-1 phe:text-sm phe:font-semibold phe:text-foreground phe:no-underline'>
                    More settings
                </PanelLink>
            </div>
            <div className='ph-quickgrid phe:mt-3 phe:grid phe:gap-3 phe:md:grid-cols-2'>
                {CHOICES.map(([key, label, options]) => (
                    <label key={key} className='phe:flex phe:items-center phe:justify-between phe:gap-3 phe:text-sm'>
                        {label}
                        <select className={field} value={value(key) ?? ''} onChange={(e) => save(key, e.target.value)}>
                            {options.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                    </label>
                ))}
                {SWITCHES.filter(([key]) => value(key) !== undefined).map(([key, label]) => (
                    <label key={key} className='phe:flex phe:items-center phe:justify-between phe:gap-3 phe:text-sm'>
                        {label}
                        <input type='checkbox' role='switch' className='ph-switch' checked={value(key) === 'true'} onChange={(e) => save(key, String(e.target.checked))} />
                    </label>
                ))}
            </div>
        </div>
    );
}

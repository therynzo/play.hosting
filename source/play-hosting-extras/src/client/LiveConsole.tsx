import { useEffect, useRef, useState } from 'react';
import { http, useServerWebsocketEvent } from '@pterodactyl/sdk';
import { attempt, field } from './server';

const clean = (line: string) => line.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\r/g, '');

/** Recent lines from the panel, then everything the server prints, as it prints it. */
export default function LiveConsole({ uuid, identifier }: { uuid: string; identifier: string }) {
    const [lines, setLines] = useState<string[]>([]);
    const [command, setCommand] = useState('');
    const pending = useRef<string[]>([]);
    const box = useRef<HTMLPreElement>(null);

    useServerWebsocketEvent('console output', (line) => void pending.current.push(clean(line)));
    useServerWebsocketEvent('install output', (line) => void pending.current.push(clean(line)));

    useEffect(() => {
        http.get(`/api/client/servers/${identifier}/logs`, { params: { size: 100 } })
            .then(({ data }) => setLines((now) => [...(data.attributes?.lines ?? data.data ?? []).map(clean), ...now].slice(-200)))
            .catch(() => undefined);
        // Draw at most five times a second, so a busy server does not slow the page.
        const timer = setInterval(() => {
            if (!pending.current.length) return;
            const next = pending.current.splice(0);
            setLines((now) => [...now, ...next].slice(-200));
        }, 200);
        return () => clearInterval(timer);
    }, [identifier]);

    useEffect(() => {
        if (box.current) box.current.scrollTop = box.current.scrollHeight;
    }, [lines]);

    return (
        <>
            <pre ref={box} className='phe:h-80 phe:overflow-auto phe:rounded-md phe:bg-black phe:p-3 phe:font-mono phe:text-xs phe:whitespace-pre-wrap phe:text-white'>
                {lines.join('\n') || 'Waiting for output…'}
            </pre>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    if (!command.trim()) return;
                    void attempt(() => http.post(`/api/client/servers/${uuid}/command`, { command }), 'Command sent');
                    setCommand('');
                }}
            >
                <input className={`${field} phe:mt-2 phe:w-full`} aria-label='Command' placeholder='Type a command…' value={command} onChange={(e) => setCommand(e.target.value)} />
            </form>
        </>
    );
}

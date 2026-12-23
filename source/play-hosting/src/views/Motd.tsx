import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { http, httpErrorToHuman, toast } from '@pterodactyl/sdk';
import { getValue, readProperties, saveProperties } from './properties';

const COLORS = ['000000', '555555', 'aaaaaa', 'ffffff', 'aa0000', 'ff5555', 'ffaa00', 'ffff55', '00aa00', '55ff55', '00aaaa', '55ffff', '0000aa', '5555ff', 'aa00aa', 'ff55ff'];
const CODES = '08f74c6e2a3b19 5d'.replace(' ', '');
const FORMATS = [['l', 'B'], ['o', 'I'], ['n', 'U'], ['m', 'S'], ['k', '?'], ['r', 'Reset']];
const SYMBOLS = ['★', '✦', '❤', '⚔', '⛏', '»', '•', '✔'];
const SMALL = 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ';

const decode = (s: string) => s.replace(/\\(u[0-9a-fA-F]{4}|n|.)/g, (_, c: string) => (c[0] === 'u' && c.length === 5 ? String.fromCharCode(parseInt(c.slice(1), 16)) : c === 'n' ? '\n' : c));
const encode = (s: string) =>
    s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[^\x20-\x7e]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** Draws a line the way the game's server list would. */
function preview(line: string): ReactNode[] {
    let style: CSSProperties = {};
    const parts = line.split(/(§x(?:§[0-9a-fA-F]){6}|§.)/);
    return parts.map((part, i) => {
        if (part.startsWith('§x')) style = { color: `#${part.slice(2).replace(/§/g, '')}` };
        else if (part.startsWith('§')) {
            const c = part[1]!.toLowerCase();
            const color = CODES.indexOf(c);
            if (color >= 0) style = { color: `#${COLORS[color]}` };
            else if (c === 'l') style = { ...style, fontWeight: 700 };
            else if (c === 'o') style = { ...style, fontStyle: 'italic' };
            else if (c === 'n' || c === 'm') style = { ...style, textDecoration: c === 'n' ? 'underline' : 'line-through' };
            else if (c === 'k') style = { ...style, filter: 'blur(2px)' };
            else if (c === 'r') style = {};
        } else return <span key={i} style={style}>{part}</span>;
        return null;
    });
}

export default function Motd({ uuid, restart }: { uuid: string; restart: () => Promise<unknown> }) {
    const [motd, setMotd] = useState('A Minecraft Server');
    const [from, setFrom] = useState('#55ff55');
    const [to, setTo] = useState('#55ffff');
    const [icon, setIcon] = useState<string | null>(null);
    const area = useRef<HTMLTextAreaElement>(null);
    const files = `/api/client/servers/${uuid}/files`;

    const loadIcon = () =>
        http.get(`${files}/contents`, { params: { file: '/server-icon.png' }, responseType: 'blob' })
            .then(({ data }) => setIcon(URL.createObjectURL(new Blob([data], { type: 'image/png' }))))
            .catch(() => setIcon(null));
    useEffect(() => {
        readProperties(uuid).then((t) => setMotd(decode(getValue(t, 'motd')))).catch(() => undefined);
        void loadIcon();
    }, [uuid]);

    /** Replaces the selected text, or inserts at the cursor. */
    const edit = (change: (selected: string) => string) => {
        const el = area.current!;
        const [a, b] = [el.selectionStart, el.selectionEnd];
        setMotd(motd.slice(0, a) + change(motd.slice(a, b)) + motd.slice(b));
        el.focus();
    };
    const gradient = () =>
        edit((selected) => {
            const chars = Array.from(selected);
            const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
            const [x, y] = [rgb(from), rgb(to)];
            return chars
                .map((c, i) => {
                    const t = chars.length > 1 ? i / (chars.length - 1) : 0;
                    const hex = x.map((v, n) => Math.round(v + (y[n]! - v) * t).toString(16).padStart(2, '0')).join('');
                    return `§x${Array.from(hex).map((h) => `§${h}`).join('')}${c}`;
                })
                .join('');
        });
    const centre = () => setMotd(motd.split('\n').map((l) => ' '.repeat(Math.max(0, Math.floor((45 - l.trim().replace(/§./g, '').length) / 2))) + l.trim()).join('\n'));

    const save = async (then?: () => Promise<unknown>) => {
        try {
            await saveProperties(uuid, { motd: encode(motd) });
            await then?.();
            toast.success(then ? 'Saved. Restarting…' : 'MOTD saved. Restart to apply it.');
        } catch (e) {
            toast.error(httpErrorToHuman(e));
        }
    };
    const upload = async (file?: File) => {
        if (!file) return;
        try {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 64;
            canvas.getContext('2d')!.drawImage(await createImageBitmap(file), 0, 0, 64, 64);
            const png = await new Promise<Blob>((done) => canvas.toBlob((b) => done(b!), 'image/png'));
            await http.post(`${files}/write`, png, { params: { file: '/server-icon.png' }, headers: { 'Content-Type': 'application/octet-stream' } });
            await loadIcon();
            toast.success('Server icon saved');
        } catch (e) {
            toast.error(httpErrorToHuman(e));
        }
    };
    const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast.success('Copied to clipboard'));
    const tool = 'ph-tool px-2 text-sm';

    return (
        <>
            <div className='ph-box ph-card2'>
                <div className='flex flex-wrap items-center justify-between gap-2'>
                    <strong>Server MOTD</strong>
                    <div className='flex gap-2'>
                        <button type='button' className={tool} onClick={() => { const t = window.prompt('Paste an MOTD (use & for colour codes)'); if (t) setMotd(t.replace(/&([0-9a-fk-orx])/gi, '§$1').replace(/\\n/g, '\n')); }}>Import</button>
                        <button type='button' className={tool} onClick={() => copy(motd.replace(/§/g, '&'))}>Share</button>
                        <button type='button' className={tool} onClick={() => copy(`motd=${encode(motd)}`)}>Copy as</button>
                    </div>
                </div>
                <div className='flex flex-wrap gap-1'>
                    {COLORS.map((c, i) => <button key={c} type='button' className='ph-swatch' style={{ background: `#${c}` }} aria-label={`Colour ${CODES[i]}`} onClick={() => edit((s) => `§${CODES[i]}${s}`)} />)}
                </div>
                <div className='flex flex-wrap items-center gap-1'>
                    {FORMATS.map(([code, label]) => <button key={code} type='button' className={tool} onClick={() => edit((s) => `§${code}${s}`)}>{label}</button>)}
                    <button type='button' className={tool} onClick={() => edit((s) => s.toLowerCase().replace(/[a-z]/g, (c) => SMALL[c.charCodeAt(0) - 97]!))}>Small caps</button>
                    <button type='button' className={tool} onClick={centre}>Centre</button>
                    {SYMBOLS.map((s) => <button key={s} type='button' className={tool} onClick={() => edit(() => s)}>{s}</button>)}
                </div>
                <div className='flex flex-wrap items-center gap-2 text-sm'>
                    Gradient <input type='color' value={from} onChange={(e) => setFrom(e.target.value)} aria-label='Gradient start' />
                    <input type='color' value={to} onChange={(e) => setTo(e.target.value)} aria-label='Gradient end' />
                    <button type='button' className={tool} onClick={gradient}>Apply to selected text</button>
                </div>
                <div className='ph-motd'>{motd.split('\n').slice(0, 2).map((line, i) => <div key={i}>{preview(line)}</div>)}</div>
                <textarea ref={area} className='ph-input ph-area' rows={2} aria-label='MOTD text' value={motd} onChange={(e) => setMotd(e.target.value.split('\n').slice(0, 2).join('\n'))} />
                <div className='flex justify-end gap-2'>
                    <button type='button' className='ph-btn !bg-secondary !text-foreground' onClick={() => save(restart)}>Save and restart</button>
                    <button type='button' className='ph-btn' onClick={() => save()}>Save</button>
                </div>
            </div>
            <div className='ph-box ph-card2'>
                <strong>Server icon</strong>
                <div className='flex items-center gap-3 text-sm'>
                    {icon && <img src={icon} alt='Current server icon' width={48} height={48} />}
                    {icon ? 'server-icon.png is in your server’s files' : 'No icon yet. Any image is resized to 64 × 64.'}
                </div>
                <div className='flex gap-2'>
                    <label className='ph-btn'>{icon ? 'Replace icon' : 'Upload icon'}<input type='file' accept='image/*' hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} /></label>
                    {icon && <button type='button' className='ph-btn !bg-destructive' onClick={() => http.post(`${files}/delete`, { root: '/', files: ['server-icon.png'] }).then(() => setIcon(null)).catch((e) => toast.error(httpErrorToHuman(e)))}>Remove</button>}
                </div>
            </div>
        </>
    );
}

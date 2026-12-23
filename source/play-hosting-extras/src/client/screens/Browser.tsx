import { useEffect, useState } from 'react';
import { ServerContentBlock } from '@pterodactyl/sdk';
import { attempt, card, dialog, field, gold, grey, grid, json, overlay, pull, useServer } from '../server';

interface Props {
    title: string;
    type: 'plugin' | 'modpack' | 'datapack';
    /** Where installed files go; without it, results only link to Modrinth. */
    directory?: string;
    loaders?: string[];
}

export default function Browser({ title, type, directory, loaders }: Props) {
    const server = useServer();
    const [query, setQuery] = useState('');
    const [search, setSearch] = useState('');
    const [version, setVersion] = useState('');
    const [page, setPage] = useState(0);
    const [result, setResult] = useState<{ hits: any[]; total_hits: number } | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState('');
    const [chosen, setChosen] = useState<{ hit: any; files: any[]; index: number } | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => { setSearch(query); setPage(0); }, 350);
        return () => clearTimeout(timer);
    }, [query]);

    useEffect(() => {
        let current = true;
        setError('');
        const facets = encodeURIComponent(JSON.stringify([[`project_type:${type}`]]));
        json<any>(`https://api.modrinth.com/v2/search?limit=12&offset=${page * 12}&query=${encodeURIComponent(search)}&facets=${facets}`)
            .then((r) => current && setResult(r))
            .catch(() => current && setError('Could not reach Modrinth. Try again in a moment.'));
        return () => { current = false; };
    }, [type, search, page]);

    const choose = async (hit: any) => {
        setBusy(hit.project_id);
        try {
            const params = new URLSearchParams();
            if (loaders) params.set('loaders', JSON.stringify(loaders));
            if (version) params.set('game_versions', JSON.stringify([version.trim()]));
            const found = await json<any[]>(`https://api.modrinth.com/v2/project/${hit.project_id}/version?${params}`);
            if (found.length) setChosen({ hit, files: found, index: 0 });
            else setError(`No compatible file for ${hit.title}.`);
        } catch {
            setError('Could not reach Modrinth. Try again in a moment.');
        }
        setBusy('');
    };

    const install = async () => {
        const { hit, files, index } = chosen!;
        const file = files[index].files.find((f: any) => f.primary) ?? files[index].files[0];
        setBusy(hit.project_id);
        await attempt(() => pull(server.uuid, file.url, directory!, file.filename), `${hit.title} installed. Restart the server to load it.`);
        setBusy('');
        setChosen(null);
    };

    return (
        <ServerContentBlock title={title}>
            <div className='phe:mb-3 phe:flex phe:flex-wrap phe:gap-2'>
                <input className={`${field} phe:min-w-0 phe:flex-1`} aria-label='Search' placeholder={`Search ${title.toLowerCase()}`} value={query} onChange={(e) => setQuery(e.target.value)} />
                {directory && <input className={`${field} phe:w-36`} aria-label='Minecraft version' placeholder='Version, e.g. 1.21.11' value={version} onChange={(e) => setVersion(e.target.value)} />}
            </div>
            {error && <p className='phe:text-sm'>{error}</p>}
            {!error && result?.hits.length === 0 && <p className='phe:text-sm'>Nothing matched. Try a shorter search.</p>}
            <div className={grid}>
                {result?.hits.map((hit) => (
                    <div key={hit.project_id} className={`${card} phe:flex phe:gap-3`}>
                        {hit.icon_url && <img src={hit.icon_url} alt='' className='phe:size-10 phe:rounded-md' />}
                        <div className='phe:min-w-0 phe:flex-1'>
                            <a href={`https://modrinth.com/${type}/${hit.slug}`} target='_blank' rel='noreferrer' className='phe:block phe:truncate phe:font-semibold phe:text-foreground'>{hit.title}</a>
                            <p className='phe:line-clamp-2 phe:text-xs phe:text-muted-foreground'>{hit.description}</p>
                        </div>
                        {directory && (
                            <button type='button' className={`${gold} phe:self-center`} disabled={!!busy} onClick={() => choose(hit)}>
                                {busy === hit.project_id ? '…' : '+'}
                            </button>
                        )}
                    </div>
                ))}
            </div>
            {result && result.total_hits > 12 && (
                <div className='phe:mt-4 phe:flex phe:justify-center phe:gap-2'>
                    <button type='button' className={grey} disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
                    <button type='button' className={grey} disabled={(page + 1) * 12 >= result.total_hits} onClick={() => setPage(page + 1)}>Next</button>
                </div>
            )}
            {chosen && (
                <div className={overlay}>
                    <div role='dialog' aria-modal='true' aria-label={`Install ${chosen.hit.title}`} className={dialog}>
                        <h2 className='phe:text-xl phe:font-bold'>Install {chosen.hit.title}</h2>
                        <label className='phe:text-sm phe:font-semibold'>
                            Version
                            <select className={`${field} phe:mt-1 phe:w-full`} value={chosen.index} onChange={(e) => setChosen({ ...chosen, index: +e.target.value })}>
                                {chosen.files.map((f, i) => <option key={f.id} value={i}>{f.name}</option>)}
                            </select>
                        </label>
                        <div className='phe:flex phe:justify-end phe:gap-2'>
                            <button type='button' className={grey} onClick={() => setChosen(null)}>Cancel</button>
                            <button type='button' className={gold} disabled={!!busy} onClick={install}>{busy ? 'Installing…' : 'Install'}</button>
                        </div>
                    </div>
                </div>
            )}
        </ServerContentBlock>
    );
}

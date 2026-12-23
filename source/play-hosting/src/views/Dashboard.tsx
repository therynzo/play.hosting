import { useState, type MouseEvent } from 'react';
import { LayoutGrid, List, Play, RotateCw, Square, Zap } from 'lucide-react';
import { bytesToString, http, httpErrorToHuman, toast, usePanelNavigate } from '@pterodactyl/sdk';
import type { ServerListItem, ViewProps } from '@pterodactyl/sdk/theme';

function Metric({ label, value, limit }: { label: string; value: string; limit: string }) {
    return (
        <div>
            <p className='ph-metric-label'>{label}</p>
            <p className='ph-metric'>{value}</p>
            <p className='text-xs text-muted-foreground'>of {limit} limit</p>
        </div>
    );
}

function Card({ item }: { item: ServerListItem }) {
    const navigate = usePanelNavigate();
    const state = item.state;
    const ready = state.kind === 'ready' ? state : null;
    const status = ready ? ready.power : state.kind === 'unavailable' ? state.reason : 'loading';
    const off = ready?.power === 'offline';
    const open = () => void navigate({ to: '/server/$id/home' as any, params: { id: item.identifier } as any });
    const size = (n?: number) => (n ? bytesToString(n) : 'no');
    const act = (run: () => void) => (event: MouseEvent) => {
        event.stopPropagation();
        run();
    };
    const kill = () => {
        if (!window.confirm(`Kill ${item.name}? Unsaved data can be lost.`)) return;
        http.post(`/api/client/servers/${item.uuid}/power`, { signal: 'kill' }).catch((e) => toast.error(httpErrorToHuman(e)));
    };

    return (
        <article className='ph-card'>
            <button type='button' className='ph-card-top' onClick={open} aria-label={`Open ${item.name}`}>
                <span className='flex items-start justify-between gap-2'>
                    <span className='min-w-0'>
                        <strong className='block truncate'>{item.name}</strong>
                        <span className='ph-private block font-mono text-xs text-muted-foreground'>{item.address}</span>
                    </span>
                    <span className='ph-status' data-status={status}>{status}</span>
                </span>
                <span className='grid grid-cols-3 gap-2'>
                    <Metric label='CPU' value={ready ? `${ready.cpu.value.toFixed(1)}%` : '–'} limit={ready?.cpu.limit ? `${ready.cpu.limit}%` : 'no'} />
                    <Metric label='MEMORY' value={ready ? bytesToString(ready.memory.value) : '–'} limit={size(ready?.memory.limit)} />
                    <Metric label='DISK' value={ready ? bytesToString(ready.disk.value) : '–'} limit={size(ready?.disk.limit)} />
                </span>
            </button>
            <div className='ph-card-foot'>
                <button type='button' title='Start' aria-label='Start' disabled={!off || !item.permissions.start || item.sending} onClick={act(item.actions.start)}><Play /></button>
                <button type='button' title='Restart' aria-label='Restart' disabled={!ready || off || !item.permissions.restart || item.sending} onClick={act(item.actions.restart)}><RotateCw /></button>
                <button type='button' title='Stop' aria-label='Stop' disabled={!ready || off || !item.permissions.stop || item.sending} onClick={act(item.actions.stop)}><Square /></button>
                <button type='button' title='Kill' aria-label='Kill' disabled={!ready || off || !item.permissions.stop} onClick={act(kill)}><Zap /></button>
            </div>
        </article>
    );
}

export default function ServerList({ model }: ViewProps<'dashboard.serverList'>) {
    const [rows, setRows] = useState(() => {
        try { return localStorage.getItem('ph-rows') === '1'; } catch { return false; }
    });
    const layout = (next: boolean) => {
        setRows(next);
        try { localStorage.setItem('ph-rows', next ? '1' : '0'); } catch { /* preference only */ }
    };
    const { pagination, totals } = model;

    return (
        <section>
            <div className='mb-6 flex flex-wrap items-end justify-between gap-3'>
                <div>
                    <h2 className='text-2xl font-bold'>Servers</h2>
                    <p className='text-sm text-muted-foreground'>{totals.servers} servers · {totals.runningOnPage} running</p>
                </div>
                <div className='flex gap-2'>
                    <div className='ph-seg'>
                        <button type='button' aria-label='Grid' aria-pressed={!rows} onClick={() => layout(false)}><LayoutGrid className='size-4' /></button>
                        <button type='button' aria-label='List' aria-pressed={rows} onClick={() => layout(true)}><List className='size-4' /></button>
                    </div>
                    {model.canViewOthers && (
                        <div className='ph-seg'>
                            <button type='button' aria-pressed={model.scope === 'mine'} onClick={() => model.actions.setScope('mine')}>Mine</button>
                            <button type='button' aria-pressed={model.scope === 'others'} onClick={() => model.actions.setScope('others')}>Others</button>
                        </div>
                    )}
                </div>
            </div>
            {!model.loading && model.servers.length === 0 && (
                <p className='ph-box p-8 text-center'>No servers here yet. Servers you own or are invited to will appear here.</p>
            )}
            <div className={rows ? 'grid gap-4' : 'grid gap-4 xl:grid-cols-2'}>
                {model.servers.map((item) => <Card key={item.uuid} item={item} />)}
            </div>
            {pagination && pagination.totalPages > 1 && (
                <div className='mt-4 flex justify-center gap-2'>
                    <button type='button' className='ph-btn' disabled={pagination.currentPage <= 1} onClick={() => model.actions.setPage(pagination.currentPage - 1)}>Previous</button>
                    <button type='button' className='ph-btn' disabled={pagination.currentPage >= pagination.totalPages} onClick={() => model.actions.setPage(pagination.currentPage + 1)}>Next</button>
                </div>
            )}
        </section>
    );
}

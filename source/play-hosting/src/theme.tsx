import type { ReactNode } from 'react';
import { Alert, ServerContentBlock, Stat, bytesToString } from '@pterodactyl/sdk';
import { Main, Slot, View, defineTheme, type ViewProps } from '@pterodactyl/sdk/theme';
import AppLayout from './views/AppLayout';
import { watchActions } from './notifications';
import './mobile';
import Settings from './views/Settings';
import Files from './views/Files';
import ServerList from './views/Dashboard';
import ServerLayout from './views/ServerLayout';
import logo from './assets/logo.png';

/** The sidebar draws account and admin navigation, so these layouts only place the page. */
function Area({ children }: { children?: ReactNode }) {
    return <Main>{children}</Main>;
}

function AuthLayout({ model, children }: ViewProps<'layout.auth'>) {
    return (
        <div className='ph-auth'>
            <p className='mb-4 flex items-center gap-2 font-semibold'>
                <img src={model.brand.logoUrl ?? logo} alt='' className='size-7' />
                <span>{model.brand.name}</span>
            </p>
            <Main>{children}</Main>
        </div>
    );
}

/** The four tiles of the reference: RAM, CPU, Storage and Uptime. */
function Stats({ model }: ViewProps<'server.stats'>) {
    const offline = model.state === 'offline' || model.state === null;
    const seconds = Math.floor(model.uptime / 1000);
    const limit = (n: number) => (n ? bytesToString(n) : 'unlimited');

    return (
        <div className='grid grid-cols-2 content-start gap-3 xl:grid-cols-1'>
            <Stat label='RAM' value={offline ? 'Offline' : bytesToString(model.memory.value)} limit={`/ ${limit(model.memory.limit)}`} />
            <Stat label='CPU' value={offline ? 'Offline' : `${model.cpu.value.toFixed(0)}%`} limit={model.cpu.limit ? `/ ${model.cpu.limit}%` : undefined} />
            <Stat label='Storage' value={bytesToString(model.disk.value)} limit={`/ ${limit(model.disk.limit)}`} />
            <Stat label='Uptime' value={offline ? 'Offline' : `${Math.floor(seconds / 3600)}h ${Math.floor(seconds / 60) % 60}m ${seconds % 60}s`} />
        </div>
    );
}

/** Terminal on the left, usage on the right, as in the reference. */
function ConsolePage({ model, active }: ViewProps<'page.server.console'>) {
    return (
        <ServerContentBlock title={active ? 'Console' : undefined}>
            {model.notice && (
                <Alert type='warning' className='mb-4'>
                    This server is {model.notice === 'maintenance' ? 'on a node under maintenance' : model.notice}.
                </Alert>
            )}
            <Slot name='server.console.before' data={model.server} />
            <div className='grid gap-3 xl:grid-cols-[minmax(0,1fr)_15rem]'>
                <View name='server.terminal' />
                <View name='server.stats' />
            </div>
            <View name='server.graphs' className='mt-3 gap-3' />
            <Slot name='server.console.after' data={model.server} />
            {model.features.map((name) => (
                <View key={name} name={name} />
            ))}
        </ServerContentBlock>
    );
}

/** As in the reference: Start while offline, otherwise Restart and Stop. */
function Power({ model }: ViewProps<'server.power'>) {
    const { actions, enabled, permissions, killable } = model;
    const offline = model.state === 'offline' || model.state === null;

    return (
        <div className='flex gap-2'>
            {offline && permissions.start && (
                <button type='button' className='ph-btn' disabled={!enabled.start} onClick={actions.start}>▶ Start</button>
            )}
            {!offline && permissions.restart && (
                <button type='button' className='ph-btn !bg-secondary !text-foreground' disabled={!enabled.restart} onClick={actions.restart}>↻ Restart</button>
            )}
            {!offline && permissions.stop && (
                <button
                    type='button'
                    className='ph-btn !bg-destructive'
                    disabled={!enabled.stop && !enabled.kill}
                    onClick={() => {
                        if (!killable) actions.stop();
                        else if (window.confirm('Kill the server? This can corrupt data.')) actions.kill();
                    }}
                >
                    ■ {killable ? 'Kill' : 'Stop'}
                </button>
            )}
        </div>
    );
}

watchActions();

export default defineTheme({
    views: {
        'page.server.settings': Settings,
        'page.server.files': Files,
        'dashboard.serverList': ServerList,
        'layout.app': AppLayout,
        'layout.server': ServerLayout,
        'layout.account': Area,
        'layout.admin': Area,
        'layout.auth': AuthLayout,
        'page.server.console': ConsolePage,
        'server.stats': Stats,
        'server.power': Power,
    },
});

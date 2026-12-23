import { useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronsLeft, ChevronsUpDown, Eye, LifeBuoy, LogOut, Menu, MessageCircle, Moon, Activity, UserRound, X } from 'lucide-react';
import { Avatar, NamedIcon, PanelLink, SpinnerOverlay, http, toast, usePanelLocation, usePanelNavigate } from '@pterodactyl/sdk';
import { Main, Navigation, NavigationLink, Slot, View, type NavItem, type ViewProps } from '@pterodactyl/sdk/theme';
import TopMenu from './TopMenu';
import Toolbar from './Toolbar';
import { useMobile } from '../mobile';
import logo from '../assets/logo.png';

/** Order and grouping from the reference. Anything not listed is kept, under Tools. */
const SERVER_GROUPS: [string, string[]][] = [
    ['Your server', ['home', 'index', 'files', 'network', 'settings', 'startup']],
    ['Install', ['software', 'modpacks', 'plugins', 'marketplace']],
    ['Tools', ['players', 'users', 'backups', 'databases', 'schedules', 'activity']],
];
const LABELS: Record<string, string> = { users: 'Subusers' };
const ICONS: Record<string, string> = { index: 'chevron-right', files: 'folder-open', backups: 'cloud-upload', software: 'code', network: 'ethernet-port', modpacks: 'puzzle', marketplace: 'gamepad-2' };

const setting = (name: string) => document.documentElement.getAttribute(`data-ph-${name}`) || null;
const stored = (key: string) => {
    try { return localStorage.getItem(key) === '1'; } catch { return false; }
};
const store = (key: string, on: boolean) => {
    try { localStorage.setItem(key, on ? '1' : '0'); } catch { /* preference only */ }
};

function Items({ items, account }: { items: readonly NavItem[]; account?: boolean }) {
    return (
        <Navigation items={items}>
            {(item, { badge }) => {
                const label = (!account && !item.extensionId && LABELS[item.id]) || item.label;
                const icon = (!account && ICONS[item.id]) || item.icon;
                return (
                    <NavigationLink item={item} className='ph-item' title={label}>
                        {icon && <NamedIcon name={icon} aria-hidden />}
                        <span className='ph-label min-w-0 flex-1 truncate'>{label}</span>
                        <span className='ph-wide'>{badge}</span>
                    </NavigationLink>
                );
            }}
        </Navigation>
    );
}

function ExternalItem({ name, label, icon }: { name: string; label: string; icon: ReactNode }) {
    const url = setting(name);
    return url ? (
        <a href={url} target='_blank' rel='noreferrer' className='ph-item' title={label}>
            {icon}
            <span className='ph-label'>{label}</span>
        </a>
    ) : null;
}

function ServerSwitcher({ uuid, name }: { uuid: string; name: string }) {
    const navigate = usePanelNavigate();
    const { data } = useQuery({
        queryKey: ['play-hosting', 'servers'],
        queryFn: async () => (await http.get('/api/client?per_page=100')).data.data.map((s: any) => s.attributes),
    });
    return (
        <label className='ph-box ph-wide relative mt-3 block px-3 py-2'>
            <span className='ph-group block p-0'>Currently managing</span>
            <span className='flex items-center justify-between gap-2 text-sm font-semibold'>
                <span className='truncate'>{name}</span>
                <ChevronsUpDown className='size-3.5 flex-none' aria-hidden />
            </span>
            <select
                aria-label='Switch server'
                className='absolute inset-0 w-full cursor-pointer opacity-0'
                value={uuid}
                onChange={(e) => {
                    const next = data?.find((s: any) => s.uuid === e.target.value);
                    if (next) void navigate({ to: '/server/$id/home' as any, params: { id: next.identifier } as any });
                }}
            >
                {(data ?? [{ uuid, name }]).map((s: any) => (
                    <option key={s.uuid} value={s.uuid}>{s.name}</option>
                ))}
            </select>
        </label>
    );
}

export default function AppLayout({ model, children }: ViewProps<'layout.app'>) {
    const { area, user, brand, scheme, setScheme } = model;
    const { pathname } = usePanelLocation();
    const mobile = useMobile();
    const [drawer, setDrawer] = useState(false);
    const [menu, setMenu] = useState(false);
    const [collapsed, setCollapsed] = useState(() => stored('ph-collapsed'));
    const [streamer, setStreamer] = useState(() => stored('ph-streamer'));

    // Set by the sign-up form just before it reloads into the panel.
    useEffect(() => {
        try {
            if (!sessionStorage.getItem('ph-welcome')) return;
            sessionStorage.removeItem('ph-welcome');
        } catch { return; }
        setTimeout(() => toast.success('Account created. Welcome!'), 500);
    }, []);
    useEffect(() => { setDrawer(false); setMenu(false); }, [pathname]);
    useEffect(() => {
        document.documentElement.toggleAttribute('data-ph-streamer', streamer);
        store('ph-streamer', streamer);
    }, [streamer]);

    const mark = (
        <PanelLink destination={{ to: '/' }} className='flex items-center gap-2 px-1 font-bold text-foreground no-underline'>
            <img src={brand.logoUrl ?? logo} alt={brand.name} className='h-8 w-auto' />
            <span className='ph-label text-xl tracking-tight'>{brand.name}</span>
        </PanelLink>
    );

    let navigation: ReactNode;
    if (area.kind === 'server') {
        const all = area.adminLink ? [...area.nav.items, area.adminLink] : area.nav.items;
        const known = SERVER_GROUPS.flatMap(([, ids]) => ids);
        navigation = (
            <>
                <ServerSwitcher uuid={area.uuid} name={area.name} />
                <Slot name='server.navigation.before' data={area.server} />
                {SERVER_GROUPS.map(([title, ids]) => {
                    const items = ids.flatMap((id) => all.filter((i) => i.id === id));
                    if (title === 'Tools') items.push(...all.filter((i) => !known.includes(i.id)));
                    return (
                        <div key={title}>
                            <p className='ph-group'>{title}</p>
                            <Items items={items} />
                            {title === 'Your server' && <ExternalItem name='support' label='Support' icon={<LifeBuoy />} />}
                        </div>
                    );
                })}
                <Slot name='server.navigation.after' data={area.server} />
            </>
        );
    } else if (area.kind === 'account' || area.kind === 'admin') {
        navigation = (
            <div>
                <PanelLink destination={{ to: '/' }} exact className='ph-item mt-3'>
                    <NamedIcon name='layers' aria-hidden />
                    <span className='ph-label'>Servers</span>
                </PanelLink>
                <p className='ph-group'>{area.kind === 'account' ? 'Your account' : 'Administration'}</p>
                <Slot name={area.kind === 'account' ? 'account.navigation.before' : 'panel.navigation.before'} />
                <Items items={area.nav.items} account />
                <Slot name={area.kind === 'account' ? 'account.navigation.after' : 'panel.navigation.after'} />
            </div>
        );
    } else {
        navigation = (
            <div>
                <p className='ph-group'>Dashboard</p>
                {model.links.map((link) => (
                    <PanelLink key={link.id} destination={link.destination} exact={link.exact} className='ph-item' title={link.label}>
                        <NamedIcon name={link.icon} aria-hidden />
                        <span className='ph-label'>{link.id === 'dashboard' ? 'Servers' : link.label}</span>
                    </PanelLink>
                ))}
                <ExternalItem name='support' label='Support' icon={<LifeBuoy />} />
                <ExternalItem name='status' label='Status' icon={<Activity />} />
                <ExternalItem name='discord' label='Discord' icon={<MessageCircle />} />
            </div>
        );
    }

    const premium = setting('premium');

    return (
        <div className={`ph-shell ${mobile ? '' : 'flex'}`}>
            <SpinnerOverlay visible={model.signingOut} fixed />
            {mobile && <TopMenu logo={brand.logoUrl ?? logo} name={brand.name} onOpen={() => setDrawer(true)} />}
            {mobile && drawer && <div className='fixed inset-0 z-40 bg-black/60' onClick={() => setDrawer(false)} />}
            <aside
                data-collapsed={!mobile && collapsed}
                className={`ph-side flex-col p-2.5 ${mobile ? `fixed inset-y-0 left-0 z-50 ${drawer ? 'flex' : 'hidden'}` : 'sticky top-0 z-20 flex h-dvh flex-none'}`}
            >
                <div className='flex items-center justify-between py-1'>
                    {mark}
                    <button
                        type='button'
                        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                        className={`ph-wide text-muted-foreground ${mobile ? 'hidden' : ''}`}
                        onClick={() => { setCollapsed(true); store('ph-collapsed', true); }}
                    >
                        <ChevronsLeft className='size-4' />
                    </button>
                    <button type='button' aria-label='Close menu' className={mobile ? 'ph-burger' : 'hidden'} onClick={() => setDrawer(false)}>
                        <X className='size-4' />
                    </button>
                </div>
                {!mobile && collapsed && (
                    <button type='button' aria-label='Expand sidebar' className='ph-item' onClick={() => { setCollapsed(false); store('ph-collapsed', false); }}>
                        <Menu />
                    </button>
                )}
                {/* Shows in a screenshot which version the phone is really running. */}
                {mobile && <p className='text-[0.65rem] text-muted-foreground'>Theme v4.11.0</p>}
                <nav aria-label='Main' className='min-h-0 flex-1 overflow-y-auto'>
                    <Slot name='nav.items.before' />
                    {navigation}
                    <Slot name='nav.items.after' />
                </nav>
                {menu && (
                    <div className='ph-box mb-2 p-1.5'>
                        <View name='app.search' className='ph-item' />
                        <PanelLink destination={{ to: '/account' }} className='ph-item'>
                            <UserRound /><span className='ph-label'>Account settings</span>
                        </PanelLink>
                        {setScheme && (
                            <button type='button' role='switch' aria-checked={scheme === 'light'} className='ph-item' onClick={() => setScheme(scheme === 'dark' ? 'light' : 'dark')}>
                                <Moon /><span className='ph-label flex-1 text-left'>Light mode</span>
                                <span className='ph-wide ph-pill'>{scheme === 'light' ? 'ON' : 'OFF'}</span>
                            </button>
                        )}
                        <button type='button' role='switch' aria-checked={streamer} className='ph-item' onClick={() => setStreamer(!streamer)}>
                            <Eye /><span className='ph-label flex-1 text-left'>Streamer mode</span>
                            <span className='ph-wide ph-pill'>{streamer ? 'ON' : 'OFF'}</span>
                        </button>
                        <button type='button' className='ph-item' onClick={model.signOut}>
                            <LogOut /><span className='ph-label'>Log out</span>
                        </button>
                    </div>
                )}
                {premium && (
                    <a href={premium} target='_blank' rel='noreferrer' className='ph-box ph-wide mb-2 block px-3 py-2 text-xs text-foreground no-underline'>
                        <strong className='block'>Need a premium server?</strong>
                        <span className='text-muted-foreground'>Use Lilypad</span>
                    </a>
                )}
                <button type='button' aria-expanded={menu} className='ph-box flex items-center gap-2 p-2 text-left' onClick={() => setMenu(!menu)}>
                    <span className='size-9 flex-none'><Avatar name={user.uuid} image={user.avatar} /></span>
                    <span className='ph-wide min-w-0 flex-1'>
                        <span className='block truncate text-xs font-semibold'>{user.username}</span>
                        <span className='ph-private block truncate text-[0.6875rem] text-muted-foreground'>{user.email}</span>
                    </span>
                    <ChevronsUpDown className='ph-wide size-3.5' aria-hidden />
                </button>
            </aside>
            <div className={`min-w-0 flex-1 ${pathname.endsWith('/home') ? 'ph-scenery' : ''}`}>
                {pathname === '/' && <Toolbar model={model} />}
                <Main>{children}</Main>
            </div>
        </div>
    );
}

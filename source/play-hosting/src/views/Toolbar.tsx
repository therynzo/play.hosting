import { Bell, LifeBuoy, LogOut, MessageCircle, Moon, ShoppingBag, Sun, UserRound, Wallet, ShieldUser } from 'lucide-react';
import { PanelLink } from '@pterodactyl/sdk';
import { View, type ViewProps } from '@pterodactyl/sdk/theme';

const CARDS = [
    ['support', 'Contact Support', 'Contact us for support', LifeBuoy],
    ['billing', 'Billing Area', 'Access the billing area', Wallet],
    ['order', 'New Service', 'Order a new service', ShoppingBag],
    ['discord', 'Discord', 'Join our community', MessageCircle],
] as const;

/** The dashboard's search, shortcuts and quick link cards. */
export default function Toolbar({ model }: { model: ViewProps<'layout.app'>['model'] }) {
    const { scheme, setScheme, user } = model;

    return (
        <div className='mx-auto mb-6 w-full max-w-[75.5rem] px-4 pt-6'>
            <div className='flex flex-wrap items-center justify-between gap-3'>
                <View name='app.search' className='ph-tool ph-search' />
                <div className='flex gap-2'>
                    {setScheme && (
                        <button type='button' className='ph-tool' aria-label='Light or dark mode' title='Light or dark mode' onClick={() => setScheme(scheme === 'dark' ? 'light' : 'dark')}>
                            {scheme === 'dark' ? <Sun /> : <Moon />}
                        </button>
                    )}
                    <PanelLink destination={{ to: '/account/activity' as any }} className='ph-tool' aria-label='Recent activity' title='Recent activity'><Bell /></PanelLink>
                    {user.rootAdmin && <PanelLink destination={{ to: '/panel' as any }} className='ph-tool' aria-label='Admin' title='Admin'><ShieldUser /></PanelLink>}
                    <PanelLink destination={{ to: '/account' }} className='ph-tool' aria-label='Account' title='Account'><UserRound /></PanelLink>
                    <button type='button' className='ph-tool' aria-label='Log out' title='Log out' onClick={model.signOut}><LogOut /></button>
                </div>
            </div>
            <div className='mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
                {CARDS.map(([key, title, text, Glyph]) => {
                    const url = document.documentElement.getAttribute(`data-ph-${key}`);
                    return (
                        <a key={key} href={url || undefined} target='_blank' rel='noreferrer' className='ph-quick' data-kind={key}>
                            <Glyph className='size-5 flex-none' />
                            <span>
                                <strong className='block text-sm'>{title}</strong>
                                <span className='text-xs opacity-70'>{url ? text : 'Link not set yet'}</span>
                            </span>
                        </a>
                    );
                })}
            </div>
        </div>
    );
}

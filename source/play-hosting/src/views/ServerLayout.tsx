import { usePanelLocation } from '@pterodactyl/sdk';
import { Copy, Pencil } from 'lucide-react';
import { useState } from 'react';
import { CopyOnClick, usePanelNavigate } from '@pterodactyl/sdk';
import RenameDialog from './RenameDialog';
import { Main, View, type ViewProps } from '@pterodactyl/sdk/theme';

/** The slim row above server pages: name, address, state and power. Tabs live in the sidebar. */
export default function ServerLayout({ model, children }: ViewProps<'layout.server'>) {
    const allocations = (model.server.attributes.relationships?.allocations as any)?.data ?? [];
    const primary = allocations.find((a: any) => a.attributes.is_default)?.attributes;
    const address = primary ? `${primary.ip_alias || primary.ip}:${primary.port}` : null;

    const [renaming, setRenaming] = useState(false);
    const navigate = usePanelNavigate();
    const home = usePanelLocation().pathname.endsWith('/home');

    return (
        <>
            <header className='ph-head' data-home={home}>
                <div className='ph-head-in'>
                <span className='ph-desk flex items-center gap-2 text-base font-semibold'>
                    {model.name}
                    <button type='button' className='cursor-pointer' aria-label='Rename server' onClick={() => setRenaming(true)}>
                        <Pencil className='size-4' />
                    </button>
                </span>
                {address && (
                    <span className='ph-desk flex items-center gap-2 text-muted-foreground'>
                        Connect with:
                        <CopyOnClick text={address}>
                            <button type='button' className='ph-private flex items-center gap-1 text-foreground'>
                                {address} <Copy className='size-3' aria-hidden />
                            </button>
                        </CopyOnClick>
                    </span>
                )}
                <span className='ph-box ml-auto flex items-center gap-2 px-3 py-1.5 capitalize'>
                    <i className={`size-2 rounded-full ${model.state === 'running' ? 'bg-success' : 'bg-muted-foreground'}`} />
                    {model.state ?? 'offline'}
                </span>
                {model.conflict === null && <View name='server.power' />}
                </div>
            </header>
            {renaming && (
                <RenameDialog
                    server={model.server.attributes}
                    onClose={() => setRenaming(false)}
                    onMotd={() => { setRenaming(false); void navigate({ to: '/server/$id/settings' as any, params: { id: model.identifier } as any, hash: 'customization' } as any); }}
                />
            )}
            <Main>{children}</Main>
        </>
    );
}

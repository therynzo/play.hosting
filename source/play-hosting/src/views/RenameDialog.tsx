import type { FormEvent } from 'react';
import { http, httpErrorToHuman, toast } from '@pterodactyl/sdk';

export async function rename(uuid: string, form: FormData) {
    try {
        await http.post(`/api/client/servers/${uuid}/settings/rename`, { name: form.get('name'), description: form.get('description') });
        toast.success('Server details saved');
        setTimeout(() => window.location.reload(), 600);
    } catch (e) {
        toast.error(httpErrorToHuman(e));
    }
}

export default function RenameDialog({ server, onClose, onMotd }: { server: any; onClose: () => void; onMotd: () => void }) {
    const submit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        void rename(server.uuid, new FormData(e.currentTarget));
        onClose();
    };
    return (
        <div className='ph-overlay'>
            <form className='ph-box ph-dialog' onSubmit={submit}>
                <h2 className='text-lg font-bold'>Change server details</h2>
                <label className='ph-label2'>Server name<input name='name' className='ph-input' defaultValue={server.name} required /></label>
                <label className='ph-label2'>Server description<input name='description' className='ph-input' defaultValue={server.description ?? ''} /></label>
                <div className='ph-box flex items-center justify-between gap-3 p-3 text-sm'>
                    <span><strong className='block'>Server MOTD</strong>The description players see in the server list</span>
                    <button type='button' className='ph-btn !bg-secondary !text-foreground' onClick={onMotd}>Change MOTD</button>
                </div>
                <div className='flex justify-end gap-2'>
                    <button type='button' className='ph-btn !bg-secondary !text-foreground' onClick={onClose}>Cancel</button>
                    <button type='submit' className='ph-btn'>Save</button>
                </div>
            </form>
        </div>
    );
}

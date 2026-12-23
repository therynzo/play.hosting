import { http, toast } from '@pterodactyl/sdk';

// The panel's own pages send their requests through this client, so one listener covers them.
const MESSAGES: [RegExp, string][] = [
    [/\/files\/delete$/, 'Files deleted'],
    [/\/files\/rename$/, 'Files renamed or moved'],
    [/\/files\/copy$/, 'File copied'],
    [/\/files\/compress$/, 'Files compressed'],
    [/\/files\/decompress$/, 'Archive extracted'],
    [/\/files\/create-folder$/, 'Folder created'],
    [/\/backups$/, 'Backup started'],
];

export function watchActions() {
    http.interceptors.response.use((response) => {
        const { method, url = '', data } = response.config;
        const body = String(JSON.stringify(data) ?? '');
        if (body.includes('.trash')) {
            if (url.endsWith('/files/rename')) toast.success('Files moved to the trash');
            return response;
        }
        // The Software page reports its own result, so its temporary file stays quiet.
        if (method && method !== 'get' && !String(JSON.stringify(data) ?? '').includes('.play-')) {
            const found = MESSAGES.find(([path]) => path.test(url));
            if (found) toast.success(found[1]);
        }
        return response;
    });
}

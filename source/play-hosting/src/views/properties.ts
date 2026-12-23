import { http } from '@pterodactyl/sdk';

const api = (uuid: string) => `/api/client/servers/${uuid}/files`;

export const readProperties = async (uuid: string) =>
    String((await http.get(`${api(uuid)}/contents`, { params: { file: '/server.properties' }, responseType: 'text' })).data);

export const getValue = (text: string, key: string) => new RegExp(`^${key.replace('.', '\\.')}=(.*)$`, 'm').exec(text)?.[1]?.replace(/\r$/, '') ?? '';

/** Writes only the changed lines into a freshly read file. */
export async function saveProperties(uuid: string, changes: Record<string, string>) {
    let text = await readProperties(uuid);
    for (const [key, value] of Object.entries(changes)) {
        const line = new RegExp(`^${key.replace('.', '\\.')}=.*$`, 'm');
        const next = `${key}=${value}`;
        text = line.test(text) ? text.replace(line, () => next) : `${text.trimEnd()}\n${next}\n`;
    }
    await http.post(`${api(uuid)}/write`, text, { params: { file: '/server.properties' }, headers: { 'Content-Type': 'text/plain' } });
}

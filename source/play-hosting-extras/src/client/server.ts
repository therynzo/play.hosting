import { http, httpErrorToHuman, toast, useCurrentServerRequired } from '@pterodactyl/sdk';

export function useServer() {
    const server: any = useCurrentServerRequired();
    const a = server.attributes ?? server;
    const allocations: any[] = a.relationships?.allocations?.data ?? [];
    const primary = allocations.find((x) => x.attributes.is_default)?.attributes;
    return {
        uuid: a.uuid as string,
        identifier: a.identifier as string,
        address: primary ? `${primary.ip_alias || primary.ip}:${primary.port}` : 'No allocation',
        limits: a.limits as { memory: number; disk: number; cpu: number },
    };
}

/** Runs an action and reports the panel's own error message if it fails. */
export async function attempt(run: () => Promise<unknown>, success: string) {
    try {
        await run();
        toast.success(success);
    } catch (error) {
        toast.error(httpErrorToHuman(error));
    }
}

/** Wings downloads the file straight into the server; the request returns once it has finished. */
export const pull = (uuid: string, url: string, directory: string, filename: string) =>
    http.post(`/api/client/servers/${uuid}/files/pull`, { url, directory, filename, foreground: true });

export const json = async <T,>(url: string): Promise<T> => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
    return response.json();
};

type Running = { name: string; version: string; build?: string };

/** What this page last installed, else what the server's own log or version file says. */
export async function currentSoftware(uuid: string): Promise<Running | null> {
    const read = async (file: string): Promise<string> => {
        try {
            const { data } = await http.get(`/api/client/servers/${uuid}/files/contents`, { params: { file }, responseType: 'text' });
            return typeof data === 'string' ? data : JSON.stringify(data);
        } catch {
            return '';
        }
    };
    const parse = (text: string) => {
        try { return JSON.parse(text); } catch { return null; }
    };

    const installed = parse(await read('/.play-software.json'));
    if (installed?.name) return installed;

    const log = await read('/logs/latest.log');
    const bukkit = /running (Paper|Purpur|Pufferfish) version .*?\(MC: ([^)]+)\)/i.exec(log);
    if (bukkit) return { name: bukkit[1]!, version: bukkit[2]! };
    // Newer Paper builds write "Paper version 26.4.1-81-..." without the "(MC: ...)" part.
    const modern = /running (Paper|Purpur|Pufferfish) version ([0-9]+(?:\.[0-9]+)+)-(\d+)/i.exec(log);
    if (modern) return { name: modern[1]!, version: modern[2]!, build: modern[3] };
    const modded = /Loading Minecraft ([\w.]+) with (Fabric) Loader/.exec(log);
    if (modded) return { name: modded[2]!, version: modded[1]! };
    const forge = /--fml\.(neoForge|forge)Version/i.exec(log);
    const vanilla = /Starting minecraft server version ([\w.]+)/.exec(log);
    if (forge && vanilla) return { name: forge[1]!.toLowerCase() === 'forge' ? 'Forge' : 'NeoForge', version: vanilla[1]! };

    const history = /-(\d+)-.*\(MC: ([^)]+)\)/.exec(parse(await read('/version_history.json'))?.currentVersion ?? '');
    if (history) return { name: 'Paper', version: history[2]!, build: history[1] };
    return vanilla ? { name: 'Vanilla', version: vanilla[1]! } : null;
}

export const overlay = 'phe:fixed phe:inset-0 phe:z-[60] phe:flex phe:items-center phe:justify-center phe:bg-black/70 phe:p-4';
export const dialog = 'phe:flex phe:max-h-full phe:w-full phe:max-w-xl phe:flex-col phe:gap-4 phe:overflow-y-auto phe:rounded-xl phe:border phe:border-border phe:bg-card phe:p-6';
export const card = 'phe:rounded-lg phe:border phe:border-border phe:bg-card phe:p-4';
export const field = 'phe:rounded-md phe:border phe:border-input phe:bg-muted phe:px-3 phe:py-2 phe:text-sm phe:text-foreground';
export const gold = 'phe:cursor-pointer phe:rounded-full phe:bg-primary phe:px-4 phe:py-1.5 phe:text-sm phe:font-semibold phe:text-primary-foreground phe:disabled:opacity-50';
export const grey = 'phe:cursor-pointer phe:rounded-full phe:bg-secondary phe:px-4 phe:py-1.5 phe:text-sm phe:font-semibold phe:text-foreground';
export const grid = 'phe:grid phe:gap-3 phe:sm:grid-cols-2 phe:xl:grid-cols-3';

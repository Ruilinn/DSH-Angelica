import z from '@deepseek-ai/schemastery';
export const Config = z.object({
    dataDir: z.string().description('Angelica data directory; defaults to <root>/Angelica/data'),
    databasePath: z.string().description('SQLite database file; defaults to <dataDir>/angelica.db'),
    filesDir: z.string().description('Attachment directory; defaults to <dataDir>/files'),
    watchDbPath: z.string().description('HiMe watch.db path; defaults to <root>/HiMe/data/watch/watch.db'),
    timezone: z.string().description('IANA time zone; defaults to the system time zone'),
    watchPollSeconds: z.number().description('HiMe watch.db polling interval in seconds; default 30, minimum 5'),
    dockerExe: z.string().description('Docker CLI path for safe watch.db snapshots; default G:/Docker/resources/bin/docker.exe'),
    watchContainer: z.string().description('HiMe WatchExporter container name; default hime-watch-exporter'),
});

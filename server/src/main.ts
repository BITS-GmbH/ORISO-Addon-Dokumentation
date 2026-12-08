import { buildApp } from './app.ts';
import { createVerifier } from './auth.ts';
import { loadConfig } from './config.ts';
import { NAME } from './core/manifest.ts';
import { migrate } from './db/migrate.ts';
import { openPool } from './db/pool.ts';
import { createHost } from './host.ts';
import { Store } from './store.ts';
import { createToolsClient } from './tools.ts';

const config = loadConfig();
const pool = openPool(config.databaseUrl);
await migrate(pool);
const store = new Store(pool);

const { app } = buildApp({
	store,
	verify: createVerifier({
		jwksUrl: `${config.addonServiceUrl}/addons/.well-known/jwks.json`,
		issuer: config.issuer,
		audience: NAME
	}),
	host: createHost({ url: `${config.addonServiceUrl}/addons/host` }),
	tools: createToolsClient({ url: config.toolsUrl }),
	timeZone: config.timeZone,
	uiDir: config.uiDir,
	logger: true
});

await app.listen({ port: config.port, host: '0.0.0.0' });
app.log.info(
	`${NAME} on :${config.port}, AddonService ${config.addonServiceUrl}, tools ${config.toolsUrl || 'off'}`
);

store
	.backfillNotesText()
	.then((filled) => filled > 0 && app.log.info(`notes text of ${filled} entr(ies) filled in`))
	.catch((error: Error) => app.log.warn(`notes text not filled in: ${error.message}`));

const stop = async () => {
	await app.close();
	await pool.end();
	process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);

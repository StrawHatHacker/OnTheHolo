import { drizzle } from 'drizzle-orm/node-postgres';
import { POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_HOST, POSTGRES_DB_NAME } from '$app/env/private';

export const db = drizzle({
	connection: {
		connectionString: `postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@${POSTGRES_HOST}:5432/${POSTGRES_DB_NAME}`,
	},
});

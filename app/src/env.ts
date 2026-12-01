import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	POSTGRES_USER: { static: true },
	POSTGRES_PASSWORD: { static: true },
	POSTGRES_DB_NAME: { static: true },
	POSTGRES_HOST: { static: true },
	ADMIN_EMAIL: { static: true },
	ADMIN_PASSWORD: { static: true },
	ADMIN_SALT: { static: true },
	ADMIN_USERNAME: { static: true },
	SECRET_PASETO_KEY: { static: true },
	PUBLIC_PASETO_KEY: { public: true, static: true },
});

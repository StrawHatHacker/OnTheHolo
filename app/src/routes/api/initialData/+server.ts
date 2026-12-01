import { CError } from '#lib/utils.ts';
import { error, json } from '@sveltejs/kit';
import { Auth } from '#lib/server/auth.ts';
import { ERROR_MAP } from '#lib/errors.ts';
import type { InitialServerData } from '#lib/types.ts';
import { ChannelQueries, UserQueries } from '#lib/server/db/queries.ts';
import { isRateLimited } from '#lib/server/ratelimits.ts';

export const GET = async ({ request, cookies, getClientAddress }) => {
	try {
		isRateLimited(Auth.getClientIp(request, getClientAddress), 'initialData');
		await Auth.verifySession(cookies);

		let initData: InitialServerData = {
			categories: await ChannelQueries.getCategoryFull(),
			users: await UserQueries.getUsers(),
		};

		return Response.json(initData);
	} catch (e) {
		if (e instanceof CError) throw error(e.status, e.message);
		throw error(500, ERROR_MAP.generalError);
	}
};

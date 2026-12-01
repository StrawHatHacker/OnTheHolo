import { CError } from '#lib/utils.ts';
import { error, json } from '@sveltejs/kit';
import { Auth } from '#lib/server/auth.ts';
import { SessionQueries, UserQueries } from '#lib/server/db/queries.ts';
import { ERROR_MAP } from '#lib/errors.ts';
import { isRateLimited } from '#lib/server/ratelimits.ts';
import { COOKIE_MAP } from '#lib/constants.ts';
import { unregisterUserConnection } from '#lib/server/sse.ts';

export const DELETE = async ({ request, cookies, getClientAddress }) => {
	try {
		isRateLimited(Auth.getClientIp(request, getClientAddress), 'auth');
		const session = await Auth.verifySession(cookies);

		await SessionQueries.deleteSessionById(session.session.id);

		unregisterUserConnection(session.user.id, session.session.id);

		cookies.delete(COOKIE_MAP.SESSION, { path: '/' });

		return Response.json({});
	} catch (e) {
		console.log(e);
		if (e instanceof CError) throw error(e.status, e.message);
		throw error(500, ERROR_MAP.generalError);
	}
};

import { CError, createCookieSettings } from '#lib/utils.ts';
import { error, json } from '@sveltejs/kit';
import { COOKIE_MAP } from '#lib/constants.ts';
import { Auth } from '#lib/server/auth.ts';
import { SessionQueries } from '#lib/server/db/queries.ts';
import { ERROR_MAP } from '#lib/errors.ts';
import { isRateLimited } from '#lib/server/ratelimits.ts';

export const GET = async ({ cookies, request, getClientAddress }) => {
	try {
		isRateLimited(Auth.getClientIp(request, getClientAddress), 'auth');

		const sessionToken = cookies.get(COOKIE_MAP.SESSION);
		if (!sessionToken) throw new CError(401, '');

		const session = await SessionQueries.getSessionByToken(sessionToken);
		if (!session) {
			cookies.delete(COOKIE_MAP.SESSION, { path: '/' });
			throw new CError(401, '');
		}

		const token = await Auth.createPrivateKey({
			sub: session.user.id + '',
			username: session.user.username,
		});

		cookies.set(COOKIE_MAP.SESSION, token, createCookieSettings());

		await SessionQueries.deleteSessionById(session.session.id);
		await SessionQueries.createSession(session.user.id, token);

		return Response.json({});
	} catch (e) {
		if (e instanceof CError) throw error(e.status, e.message);
		throw error(500, ERROR_MAP.generalError);
	}
};

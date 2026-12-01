import { CError } from '#lib/utils.ts';
import { error, json } from '@sveltejs/kit';
import { Auth } from '#lib/server/auth.ts';
import { ERROR_MAP } from '#lib/errors.ts';
import { ImageGen } from '#lib/server/utils.js';
import { isRateLimited } from '#lib/server/ratelimits.ts';

export const GET = async ({ request, cookies, getClientAddress }) => {
	try {
		isRateLimited(Auth.getClientIp(request, getClientAddress), 'media');
		const session = await Auth.verifySession(cookies);

		const filename = await ImageGen.profileImage(Auth.generateRandom(16) + session.user.id);

		return Response.json({ filename });
	} catch (e) {
		if (e instanceof CError) throw error(e.status, e.message);
		throw error(500, ERROR_MAP.generalError);
	}
};

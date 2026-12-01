import * as z from 'zod';
import { CError } from '#lib/utils.ts';
import { error, json } from '@sveltejs/kit';
import { Auth } from '#lib/server/auth.ts';
import { UserQueries } from '#lib/server/db/queries.ts';
import { ERROR_MAP } from '#lib/errors.ts';
import type { UserToEdit } from '#lib/types.ts';
import { isRateLimited } from '#lib/server/ratelimits.ts';
import { USER_PRIVILEGE_STATUS } from '#lib/constants.ts';

const bodySchemaC = z.object({
	email: z.email({ error: ERROR_MAP.invalidEmail }).lowercase().trim(),
});
const bodySchema = z.compile(bodySchemaC);

export const PUT = async ({ request, cookies, getClientAddress }) => {
	try {
		isRateLimited(Auth.getClientIp(request, getClientAddress), 'auth');
		const session = await Auth.verifySession(cookies);

		if (session.user.privilege_status === USER_PRIVILEGE_STATUS.ADMIN)
			throw new CError(400, ERROR_MAP.adminCannotChangeEmail);

		let v = bodySchema.safeParse(await request.json());
		if (!v.success) throw new CError(400, v.error.issues[0]?.message);

		let [userExists] = await UserQueries.getUserByEmail(v.data.email);
		if (userExists) throw new CError(400, ERROR_MAP.invalidEmail);

		const userToEdit: Partial<UserToEdit> = {
			email: v.data.email,
			updated_at: new Date(),
		};

		await UserQueries.updateUser(userToEdit, session.user.id);

		return Response.json({});
	} catch (e) {
		if (e instanceof CError) throw error(e.status, e.message);
		throw error(500, ERROR_MAP.generalError);
	}
};

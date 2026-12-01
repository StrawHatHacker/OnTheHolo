import { CError } from '#lib/utils.ts';
import { error, json } from '@sveltejs/kit';
import { Auth } from '#lib/server/auth.ts';
import { ChannelQueries, MessageQueries } from '#lib/server/db/queries.ts';
import { ERROR_MAP } from '#lib/errors.ts';
import type {
	AddMessagePayload,
	DeleteMessagePayload,
	EditMessagePayload,
	SSEMessage,
} from '#lib/types.ts';
import { getAllSSEUsers, sendSSEToUsers } from '#lib/server/sse.ts';
import { SETTINGS } from '#lib/settings.js';
import { isRateLimited } from '#lib/server/ratelimits.ts';
import { USER_PRIVILEGE_STATUS } from '#lib/constants.ts';

export const GET = async ({ request, url, cookies, getClientAddress }) => {
	try {
		isRateLimited(Auth.getClientIp(request, getClientAddress), 'normal');
		const session = await Auth.verifySession(cookies);

		const pageQueryParam = url.searchParams.get('page');
		const page = Number.parseInt(pageQueryParam ?? '');
		if (Number.isNaN(page) || page < 1) {
			throw new CError(400, ERROR_MAP.generalError);
		}

		const channelIdParam = url.searchParams.get('channelId');
		const channelId = Number.parseInt(channelIdParam ?? '');
		if (Number.isNaN(channelId)) {
			throw new CError(400, ERROR_MAP.generalError);
		}

		const { messages, hasMore } = await ChannelQueries.getChannelMessages(channelId, page);

		return Response.json({ messages, hasMore });
	} catch (e) {
		if (e instanceof CError) throw error(e.status, e.message);
		throw error(500, ERROR_MAP.generalError);
	}
};

const validatePostBody = (body: any) => {
	const channelIdNum = Number(body.channelId);

	if (!body.channelId || Number.isNaN(channelIdNum))
		throw new CError(400, ERROR_MAP.channelNotFound);
	if (
		!body.content ||
		!(typeof body.content === 'string') ||
		body.content.length < 1 ||
		body.content.length > SETTINGS.PUBLIC_MAX_MESSAGE_LENGTH
	)
		throw new CError(400, ERROR_MAP.messageLengthFailure);
	if (!!body.replyToMessageId) {
		if (Number.isNaN(Number(body.replyToMessageId))) {
			throw new CError(400, ERROR_MAP.invalidReplyMessage);
		}
	}

	const data: AddMessagePayload = {
		channelId: channelIdNum,
		content: body.content,
		replyToMessageId: body.replyToMessageId ?? null,
	};

	return data;
};
export const POST = async ({ request, cookies, getClientAddress }) => {
	try {
		isRateLimited(Auth.getClientIp(request, getClientAddress), 'normal');
		const session = await Auth.verifySession(cookies);
		const data = validatePostBody(await request.json());

		const msg = await MessageQueries.addMessage({
			channelId: data.channelId,
			content: data.content,
			userId: session.user.id,
			replyToMessageId: data.replyToMessageId,
		});

		sendSSEToUsers<SSEMessage>(getAllSSEUsers(), 'message:create', {
			message: msg,
		});

		return Response.json(msg);
	} catch (e) {
		if (e instanceof CError) throw error(e.status, e.message);
		throw error(500, ERROR_MAP.generalError);
	}
};

const validatePutBody = (body: any) => {
	const messageIdNum = Number(body.messageId);
	const channelIdNum = Number(body.channelId);

	if (Number.isNaN(channelIdNum)) throw new CError(400, ERROR_MAP.channelNotFound);
	if (Number.isNaN(messageIdNum)) throw new CError(400, ERROR_MAP.channelNotFound);
	if (
		!body.content ||
		!(typeof body.content === 'string') ||
		body.content.length < 1 ||
		body.content.length > SETTINGS.PUBLIC_MAX_MESSAGE_LENGTH
	)
		throw new CError(400, ERROR_MAP.messageLengthFailure);

	const data: EditMessagePayload = {
		channelId: channelIdNum,
		messageId: messageIdNum,
		content: body.content,
	};

	return data;
};
export const PUT = async ({ request, cookies, getClientAddress }) => {
	try {
		isRateLimited(Auth.getClientIp(request, getClientAddress), 'normal');
		const session = await Auth.verifySession(cookies);
		const data = validatePutBody(await request.json());

		const messageFull = await MessageQueries.getFullMessageById(data.channelId, data.messageId);
		if (!messageFull) throw new CError(400, ERROR_MAP.messageNotFound);
		if (messageFull.message.user_id !== session.user.id)
			throw new CError(400, ERROR_MAP.generalError);

		const editedMessage = await MessageQueries.editMessage({
			messageId: messageFull.message.id,
			channelId: messageFull.message.channel_id,
			userId: session.user.id,
			content: data.content,
		});

		sendSSEToUsers<SSEMessage>(getAllSSEUsers(), 'message:edit', {
			message: editedMessage,
		});

		return Response.json({});
	} catch (e) {
		if (e instanceof CError) throw error(e.status, e.message);
		throw error(500, ERROR_MAP.generalError);
	}
};

const validateDeleteBody = (body: any) => {
	const channelIdNum = Number(body.channelId);
	const messageIdNum = Number(body.messageId);

	if (Number.isNaN(channelIdNum)) throw new CError(400, ERROR_MAP.channelNotFound);
	if (Number.isNaN(messageIdNum)) throw new CError(400, ERROR_MAP.messageNotFound);

	const data: DeleteMessagePayload = {
		channelId: channelIdNum,
		messageId: messageIdNum,
	};

	return data;
};
export const DELETE = async ({ request, cookies, getClientAddress }) => {
	try {
		isRateLimited(Auth.getClientIp(request, getClientAddress), 'normal');
		const session = await Auth.verifySession(cookies);
		const data = validateDeleteBody(await request.json());

		const messageFull = await MessageQueries.getFullMessageById(data.channelId, data.messageId);
		if (!messageFull) throw new CError(400, ERROR_MAP.messageNotFound);
		if (
			messageFull.message.user_id !== session.user.id &&
			session.user.privilege_status !== USER_PRIVILEGE_STATUS.ADMIN
		)
			throw new CError(400, ERROR_MAP.generalError);

		await MessageQueries.deleteMessage({
			messageId: messageFull.message.id,
			channelId: messageFull.message.channel_id,
			userId: messageFull.message.user_id,
		});

		sendSSEToUsers<SSEMessage>(getAllSSEUsers(), 'message:delete', {
			message: messageFull.message,
		});

		return Response.json({});
	} catch (e) {
		if (e instanceof CError) throw error(e.status, e.message);
		throw error(500, ERROR_MAP.generalError);
	}
};

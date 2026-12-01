import type { ChannelTypeValues, USER_ACTIVITY_STATUS_VALUES } from './constants';
import type { SessionQueries } from './server/db/queries';
import type { categoriesTable, channelsTable, messagesTable, usersTable } from './server/db/schema';

export type User = Omit<typeof usersTable.$inferSelect, 'password' | 'salt' | 'email'>;

export type SessionWithUser = Awaited<ReturnType<typeof SessionQueries.getSessionByToken>>;

export type UserSelf = NonNullable<SessionWithUser>['user'];

export type UserToEdit = Omit<
	typeof usersTable.$inferSelect,
	'id' | 'salt' | 'privilege_status' | 'created_at'
>;

export type Message = typeof messagesTable.$inferSelect;

export type Channel = typeof channelsTable.$inferSelect;

export type Category = typeof categoriesTable.$inferSelect;

export type ChannelWithMessages = Channel & {
	messages: Message[];
	typedMessage: string;
	page: number;
	/** True if there are older messages that can be fetched on scroll up */
	hasMore: boolean;
	/** px between the viewport bottom and the end of the list. null = never visited */
	pxFromBottom: number | null;
};

export type CategoryFull = Category & {
	channels: ChannelWithMessages[];
};

export type InitialServerData = {
	categories: CategoryFull[];
	users: User[];
};

export type GlobalLocals = {
	lastUser: {
		username: string;
	} | null;
};

export type PasetoSignPayload = {
	sub: string;
	username: string;
};

export type PasetoVerifiedPayload = PasetoSignPayload & {
	iat: number;
	exp: number;
};

export type AddCategoryPayload = {
	name: string;
};

export type AddCategoryData = {
	name: string;
};

export type EditCategoryPayload = {
	categoryId: number;
	name: string;
};

export type EditCategoryData = {
	categoryId: number;
	name: string;
};

export type DeleteCategoryPayload = {
	categoryId: number;
};

export type DeleteCategoryData = {
	categoryId: number;
};

export type AddChannelPayload = {
	name: string;
	channelType: ChannelTypeValues;
	categoryId: number;
};

export type AddChannelData = {
	name: string;
	channelType: ChannelTypeValues;
	categoryId: number;
};

export type EditChannelPayload = {
	channelId: number;
	name: string;
};

export type EditChannelData = {
	channelId: number;
	name: string;
};

export type DeleteChannelPayload = {
	channelId: number;
};

export type AddMessagePayload = {
	channelId: number;
	content: string;
	replyToMessageId: number | null;
};

export type AddMessageData = {
	channelId: number;
	content: string;
	userId: number;
	replyToMessageId: number | null;
};

export type EditMessagePayload = {
	channelId: number;
	messageId: number;
	content: string;
};

export type EditMessageData = {
	channelId: number;
	messageId: number;
	userId: number;
	content: string;
};

export type DeleteMessagePayload = {
	channelId: number;
	messageId: number;
};

export type DeleteMessageData = {
	messageId: number;
	channelId: number;
	userId: number | null;
};

export type EditUserPayload = {
	pfpFilename: string | null;
};

export type MediaUploadResponse = {
	filename: string;
};

export type SSEMessage = {
	message: Message;
};

export type SSEChannel = {
	// TODO channel already has category_id
	categoryId: number;
	channel: Channel;
};

export type SSEUser = {
	user: User;
};

export type SSEUserDeleted = {
	userId: number;
	deleteAllTraces: boolean;
};

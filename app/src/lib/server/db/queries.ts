import { CHANNEL_MESSAGES_PER_PAGE, USER_PRIVILEGE_STATUS, USER_STATUS } from '#lib/constants.ts';
import type {
	AddCategoryData,
	AddChannelData,
	AddMessageData,
	Category,
	CategoryFull,
	Channel,
	DeleteCategoryData,
	DeleteMessageData,
	EditCategoryData,
	EditChannelData,
	EditMessageData,
	Message,
	UserToEdit,
} from '#lib/types.ts';
import { db } from '#lib/server/db/index.ts';
import {
	categoriesTable,
	channelsTable,
	messagesTable,
	safeUserFields,
	sessionsTable,
	usersTable,
} from '#lib/server/db/schema.ts';
import { eq, and, sql, asc, getTableColumns, getColumns, lte, desc } from 'drizzle-orm';

export class UserQueries {
	static async getUserById(id: number) {
		return (await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1))?.[0];
	}

	static async getUserByEmail(email: string) {
		return await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
	}

	static async getUserByUsername(username: string) {
		return await db.select().from(usersTable).where(eq(usersTable.username, username)).limit(1);
	}

	static async createUser(newUser: typeof usersTable.$inferInsert) {
		return await db.insert(usersTable).values({
			username: newUser.username,
			email: newUser.email,
			password: newUser.password,
			salt: newUser.salt,
			status: USER_STATUS.ACTIVE,
			privilege_status: USER_PRIVILEGE_STATUS.NORMAL,
			profile_image: newUser.profile_image,
			created_at: new Date(),
			updated_at: new Date(),
		});
	}

	static async getUsers() {
		return await db
			.select(safeUserFields)
			.from(usersTable)
			.where(eq(usersTable.status, USER_STATUS.ACTIVE))
			.orderBy(
				sql`CASE WHEN ${usersTable.privilege_status} = ${USER_PRIVILEGE_STATUS.ADMIN} THEN 0 ELSE 1 END`,
				asc(usersTable.username)
			);
	}

	static async updateUser(user: Partial<UserToEdit>, userId: number) {
		return (
			await db
				.update(usersTable)
				.set(user)
				.where(eq(usersTable.id, userId))
				.returning(safeUserFields)
		)?.[0];
	}

	static async deleteAllUserMessages(userId: number) {
		await db.delete(messagesTable).where(eq(messagesTable.user_id, userId));
	}

	static async deleteUser(userId: number) {
		await db.delete(usersTable).where(eq(usersTable.id, userId));
	}
}

export class SessionQueries {
	static async createSession(userId: number, token: string) {
		return await db.insert(sessionsTable).values({
			user_id: userId,
			token,
			created_at: new Date(),
		});
	}

	static async deleteSessionById(id: number) {
		return await db.delete(sessionsTable).where(eq(sessionsTable.id, id));
	}

	static async deleteUserSessions(userId: number) {
		return await db.delete(sessionsTable).where(eq(sessionsTable.user_id, userId));
	}

	static async getSessionByToken(token?: string) {
		if (!token) return null;

		return (
			(
				await db
					.select({
						session: {
							id: sessionsTable.id,
							createdAt: sessionsTable.created_at,
						},
						user: {
							...safeUserFields,
							email: usersTable.email,
						},
					})
					.from(sessionsTable)
					.innerJoin(
						usersTable,
						and(eq(sessionsTable.user_id, usersTable.id), eq(usersTable.status, USER_STATUS.ACTIVE))
					)
					.where(eq(sessionsTable.token, token))
					.limit(1)
			)?.[0] || null
		);
	}
}

export class ChannelQueries {
	static async getChannelMessages(channelId: number, messagePage: number) {
		const rows = await db
			.select()
			.from(messagesTable)
			.where(eq(messagesTable.channel_id, channelId))
			.orderBy(desc(messagesTable.created_at), desc(messagesTable.id))
			.limit(CHANNEL_MESSAGES_PER_PAGE + 1) // one extra row to detect more pages
			.offset((messagePage - 1) * CHANNEL_MESSAGES_PER_PAGE);

		const hasMore = rows.length > CHANNEL_MESSAGES_PER_PAGE;
		const messages = rows.slice(0, CHANNEL_MESSAGES_PER_PAGE).reverse();

		return { messages, hasMore };
	}

	static async getCategoryFull(): Promise<CategoryFull[]> {
		const rankedMessages = db
			.select({
				...getColumns(messagesTable),
				rn: sql<number>`row_number() over (
			partition by ${messagesTable.channel_id}
			order by ${messagesTable.created_at} desc, ${messagesTable.id} desc
		)`.as('rn'),
			})
			.from(messagesTable)
			.as('ranked_messages');

		const rows = await db
			.select({
				category: categoriesTable,
				channel: channelsTable,
				message: getColumns(rankedMessages),
			})
			.from(categoriesTable)
			.leftJoin(channelsTable, eq(categoriesTable.id, channelsTable.category_id))
			.leftJoin(
				rankedMessages,
				and(
					eq(channelsTable.id, rankedMessages.channel_id),
					lte(rankedMessages.rn, CHANNEL_MESSAGES_PER_PAGE)
				)
			)
			.orderBy(asc(categoriesTable.id), asc(channelsTable.id), asc(rankedMessages.created_at));

		const categories = new Map<number, CategoryFull>();

		for (const row of rows) {
			let category = categories.get(row.category.id);

			if (!category) {
				category = {
					...row.category,
					channels: [],
				};

				categories.set(category.id, category);
			}

			if (!row.channel) {
				continue;
			}

			let channel = category.channels.find((channel) => channel.id === row.channel!.id);

			if (!channel) {
				channel = {
					...row.channel,
					messages: [],
					typedMessage: '',
					page: 1,
					hasMore: true,
					pxFromBottom: null,
				};

				category.channels.push(channel);
			}

			if (row.message) {
				channel.messages.push(row.message);
			}
		}

		return categories.values().toArray();
	}

	static async getCategoryByChannelId(channelId: number) {
		return (
			await db
				.select({ category: categoriesTable })
				.from(channelsTable)
				.innerJoin(categoriesTable, eq(channelsTable.category_id, categoriesTable.id))
				.where(eq(channelsTable.id, channelId))
				.limit(1)
		)?.[0]?.category;
	}

	static async addCategory(data: AddCategoryData): Promise<Category> {
		const categoryCount = await db.$count(categoriesTable);

		return (
			await db
				.insert(categoriesTable)
				.values({
					name: data.name,
					order: categoryCount + 1,
					created_at: new Date(),
					updated_at: new Date(),
				})
				.returning()
		)?.[0];
	}

	static async editCategory(data: EditCategoryData): Promise<Category> {
		return (
			await db
				.update(categoriesTable)
				.set({
					name: data.name,
				})
				.where(eq(categoriesTable.id, data.categoryId))
				.returning()
		)?.[0];
	}

	static async deleteCategory(data: DeleteCategoryData) {
		const categoryChannels = await db
			.select()
			.from(channelsTable)
			.where(eq(channelsTable.category_id, data.categoryId));

		for (const channel of categoryChannels) {
			await this.deleteChannel(channel.id);
		}

		return (
			await db.delete(categoriesTable).where(eq(categoriesTable.id, data.categoryId)).returning()
		)?.[0];
	}

	static async getChannels() {
		return await db.select().from(channelsTable);
	}

	static async addChannel(data: AddChannelData): Promise<Channel> {
		return (
			await db
				.insert(channelsTable)
				.values({
					name: data.name,
					type: data.channelType,
					category_id: data.categoryId,
					created_at: new Date(),
					updated_at: new Date(),
				})
				.returning()
		)?.[0];
	}

	static async editChannel(data: EditChannelData): Promise<Channel> {
		return (
			await db
				.update(channelsTable)
				.set({
					name: data.name,
					updated_at: new Date(),
				})
				.where(eq(channelsTable.id, data.channelId))
				.returning()
		)?.[0];
	}

	static async deleteChannel(channelId: number) {
		// Delete all messages in the channel, because of foreign key constraint
		await db.delete(messagesTable).where(eq(messagesTable.channel_id, channelId));

		// TODO when media upload is added, we also need to delete all the media asynchronously

		return (await db.delete(channelsTable).where(eq(channelsTable.id, channelId)).returning())?.[0];
	}
}

export class MessageQueries {
	static async getFullMessageById(channelId: number, messageId: number) {
		return (
			await db
				.select({
					message: messagesTable,
					channel: channelsTable,
					category: categoriesTable,
				})
				.from(messagesTable)
				.innerJoin(channelsTable, eq(messagesTable.channel_id, channelsTable.id))
				.innerJoin(categoriesTable, eq(channelsTable.category_id, categoriesTable.id))
				.where(and(eq(messagesTable.id, messageId), eq(messagesTable.channel_id, channelId)))
				.limit(1)
		)?.[0];
	}

	static async addMessage(data: AddMessageData): Promise<Message> {
		return (
			await db
				.insert(messagesTable)
				.values({
					channel_id: data.channelId,
					user_id: data.userId,
					content: data.content,
					reply_to_message_id: data.replyToMessageId,
					edited: false,
					created_at: new Date(),
				})
				.returning()
		)?.[0];
	}

	static async editMessage(data: EditMessageData) {
		return (
			await db
				.update(messagesTable)
				.set({
					content: data.content,
					edited: true,
				})
				.where(
					and(
						eq(messagesTable.id, data.messageId),
						eq(messagesTable.channel_id, data.channelId),
						eq(messagesTable.user_id, data.userId)
					)
				)
				.returning()
		)?.[0];
	}

	static async deleteMessage(data: DeleteMessageData) {
		const result = await db
			.delete(messagesTable)
			.where(
				and(
					eq(messagesTable.id, data.messageId),
					eq(messagesTable.channel_id, data.channelId),
					data.userId ? eq(messagesTable.user_id, data.userId) : undefined
				)
			)
			.returning();

		return result[0];
	}
}

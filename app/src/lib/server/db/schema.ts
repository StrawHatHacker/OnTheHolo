// Relative path required here because of drizzle-orm
import {
	USER_ACTIVITY_STATUS,
	type USER_ACTIVITY_STATUS_VALUES,
	type USER_STATUS_VALUES,
} from '../../constants';
import { getColumns } from 'drizzle-orm';
import {
	boolean,
	index,
	integer,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uniqueIndex,
	varchar,
	type AnyPgColumn,
} from 'drizzle-orm/pg-core';

export const usersTable = pgTable('users', {
	id: integer().primaryKey().generatedAlwaysAsIdentity(),
	username: varchar({ length: 255 }).notNull().unique(),
	email: varchar({ length: 255 }).notNull().unique(),
	password: text().notNull().unique(),
	salt: text().notNull(),
	status: integer().notNull(),
	privilege_status: integer().notNull(),
	profile_image: text().notNull(),
	bio: text(),
	banner_image: text(),
	activity_name: varchar({ length: 255 }),
	activity_status: integer()
		.$type<USER_ACTIVITY_STATUS_VALUES>()
		.notNull()
		.default(USER_ACTIVITY_STATUS.Online),
	created_at: timestamp().notNull(),
	updated_at: timestamp().notNull(),
});
export const { password: _1, salt: _2, email: _3, ...safeUserFields } = getColumns(usersTable);

export const sessionsTable = pgTable(
	'sessions',
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity(),
		user_id: integer()
			.notNull()
			.references(() => usersTable.id),
		token: text().notNull(),
		created_at: timestamp().notNull(),
	},
	(table) => [
		// Used in `getSessionByToken`
		uniqueIndex('sessions_token_idx').on(table.token),
		// Foreign key index for the join in `getSessionByToken`
		index('sessions_user_id_idx').on(table.user_id),
	]
);

export const categoriesTable = pgTable('channel_categories', {
	id: integer().primaryKey().generatedAlwaysAsIdentity(),
	name: text().notNull(),
	order: integer().notNull(),
	created_at: timestamp().notNull(),
	updated_at: timestamp().notNull(),
});

export const channelsTable = pgTable(
	'channels',
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity(),
		category_id: integer()
			.notNull()
			.references(() => categoriesTable.id),
		name: text().notNull(),
		type: integer().notNull(),
		created_at: timestamp().notNull(),
		updated_at: timestamp().notNull(),
	},
	(table) => [
		// Crucial for `deleteCategory`, `getCategoryByChannelId`, and `getCategoryFull` joins
		index('channels_category_id_idx').on(table.category_id),
	]
);

export const messagesTable = pgTable(
	'messages',
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity(),
		channel_id: integer()
			.notNull()
			.references(() => channelsTable.id, { onDelete: 'cascade' }),
		user_id: integer().references(() => usersTable.id, { onDelete: 'set null' }),
		content: text().notNull(),
		edited: boolean().notNull().default(false),
		reply_to_message_id: integer().references((): AnyPgColumn => messagesTable.id, {
			onDelete: 'set null',
		}),
		created_at: timestamp().notNull(),
	},
	(table) => [
		// Crucial for the join in `getCategoryFull` and the bulk deletion in `deleteChannel`
		index('messages_channel_id_idx').on(table.channel_id),
		// Optimizes user lookups when fetching a specific user's messages
		index('messages_user_id_idx').on(table.user_id),
		// Optimizes lookups for the onDelete
		index('messages_reply_to_idx').on(table.reply_to_message_id),
		// Optimizes lookups for the `getChannelMessages` query
		index('messages_channel_created_idx').on(table.channel_id, table.created_at),
	]
);

export const rolesTable = pgTable('roles', {
	id: integer().primaryKey().generatedAlwaysAsIdentity(),
	name: varchar({ length: 255 }).notNull(),
	color: varchar({ length: 8 }).notNull(),
	created_at: timestamp().notNull(),
});

export const userRolesTable = pgTable(
	'user_roles',
	{
		user_id: integer()
			.notNull()
			.references(() => usersTable.id, { onDelete: 'cascade' }),
		role_id: integer()
			.notNull()
			.references(() => rolesTable.id, { onDelete: 'cascade' }),
	},
	(table) => [
		primaryKey({
			columns: [table.user_id, table.role_id],
		}),
		index('user_roles_user_id_idx').on(table.user_id),
		index('user_roles_role_id_idx').on(table.role_id),
	]
);

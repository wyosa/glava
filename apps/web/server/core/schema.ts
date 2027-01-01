import type { PictureEdit } from '../../shared/pictures'
import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { RECAP_LENGTHS } from '../../shared/answers'
import { AUTHOR_ROLES, FILE_TYPES, STATUSES } from '../../shared/books'
import { LANGUAGE_CODES } from '../../shared/languages'
import { LOCALES } from '../../shared/locales'
import { ROLES } from '../../shared/roles'

const moment = () => integer({ mode: 'timestamp_ms' })
const createdAt = () =>
   moment()
      .notNull()
      .$defaultFn(() => new Date())

// users, sessions, accounts and verifications hold the fields Better Auth reads and writes.
export const users = sqliteTable('users', {
   id: text().primaryKey(),
   name: text().notNull(),
   email: text().notNull().unique(),
   emailVerified: integer({ mode: 'boolean' }).notNull().default(false),
   image: text(),
   banner: text(),
   // What the picture was cut from. It may show what the person has cut off, so nobody else gets its address.
   imageEdit: text({ mode: 'json' }).$type<PictureEdit>(),
   bannerEdit: text({ mode: 'json' }).$type<PictureEdit>(),
   // The address of the public page at the root of the site; shared/handles.ts holds the rules.
   handle: text().unique(),
   role: text({ enum: ROLES }).notNull().default('user'),
   banned: integer({ mode: 'boolean' }).notNull().default(false),
   banReason: text(),
   banExpires: moment(),
   // false keeps a new person outside until an admin lets them in.
   approved: integer({ mode: 'boolean' }).notNull().default(true),
   createdAt: createdAt(),
   updatedAt: createdAt(),
})

const userId = () =>
   text()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' })

export const sessions = sqliteTable(
   'sessions',
   {
      id: text().primaryKey(),
      token: text().notNull().unique(),
      userId: userId(),
      ipAddress: text(),
      userAgent: text(),
      impersonatedBy: text(),
      expiresAt: moment().notNull(),
      createdAt: createdAt(),
      updatedAt: createdAt(),
   },
   (table) => [index('sessions_user').on(table.userId)],
)

export const accounts = sqliteTable(
   'accounts',
   {
      id: text().primaryKey(),
      accountId: text().notNull(),
      providerId: text().notNull(),
      userId: userId(),
      password: text(),
      accessToken: text(),
      refreshToken: text(),
      idToken: text(),
      accessTokenExpiresAt: moment(),
      refreshTokenExpiresAt: moment(),
      scope: text(),
      createdAt: createdAt(),
      updatedAt: createdAt(),
   },
   (table) => [index('accounts_user').on(table.userId)],
)

export const verifications = sqliteTable(
   'verifications',
   {
      id: text().primaryKey(),
      identifier: text().notNull(),
      value: text().notNull(),
      expiresAt: moment().notNull(),
      createdAt: createdAt(),
      updatedAt: createdAt(),
   },
   (table) => [index('verifications_identifier').on(table.identifier)],
)

export const invites = sqliteTable('invites', {
   code: text().primaryKey(),
   role: text({ enum: ROLES }).notNull(),
   // Empty for the invite the server gives the first admin.
   createdBy: text().references(() => users.id, { onDelete: 'set null' }),
   createdAt: createdAt(),
   expiresAt: moment().notNull(),
   usedAt: moment(),
})

// What the admins have chosen for the whole library, in one row. There is none until somebody changes something.
export const settings = sqliteTable('settings', {
   id: integer().primaryKey(),
   inviteOnly: integer({ mode: 'boolean' }).notNull(),
   needsApproval: integer({ mode: 'boolean' }).notNull(),
   cardLocale: text({ enum: LOCALES }),
})

export const authors = sqliteTable('authors', {
   id: text().primaryKey(),
   name: text().notNull(),
   photo: text(),
   bio: text().notNull().default(''),
})

export const series = sqliteTable('series', {
   id: text().primaryKey(),
   name: text().notNull(),
})

export const genres = sqliteTable('genres', {
   id: text().primaryKey(),
   name: text().notNull(),
})

// The words of titles, authors and series live beside it in books_fts, a full-text table of a migration written by hand.
export const books = sqliteTable('books', {
   id: text().primaryKey(),
   title: text().notNull(),
   description: text().notNull().default(''),
   cover: text(),
   age: integer(),
   // Of the first publication; before our era it is negative.
   year: integer(),
   // Of a work nobody can date to a year: 12 is the 12th century, -8 the 8th before our era. A book with a year has none.
   century: integer(),
   language: text({ enum: LANGUAGE_CODES }),
   seriesId: text().references(() => series.id, { onDelete: 'set null' }),
   // The place in the series: 1, 2, and 1.5 for a story between them.
   seriesNumber: real(),
   createdAt: createdAt(),
})

const bookId = () =>
   text()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' })

export const bookAuthors = sqliteTable(
   'book_authors',
   {
      bookId: bookId(),
      authorId: text()
         .notNull()
         .references(() => authors.id, { onDelete: 'cascade' }),
      role: text({ enum: AUTHOR_ROLES }).notNull(),
      position: integer().notNull(),
   },
   (table) => [
      primaryKey({ columns: [table.bookId, table.role, table.authorId] }),
      index('book_authors_author').on(table.authorId),
   ],
)

export const bookGenres = sqliteTable(
   'book_genres',
   {
      bookId: bookId(),
      genreId: text()
         .notNull()
         .references(() => genres.id, { onDelete: 'cascade' }),
   },
   (table) => [primaryKey({ columns: [table.bookId, table.genreId] }), index('book_genres_genre').on(table.genreId)],
)

export const files = sqliteTable(
   'files',
   {
      id: text().primaryKey(),
      bookId: bookId(),
      type: text({ enum: FILE_TYPES }).notNull(),
      // The name in the storage, inside the folder of books; name is the one the file was uploaded with.
      path: text().notNull(),
      name: text().notNull(),
      // What readers see in place of that name when they choose between the texts of a book.
      title: text(),
      size: integer().notNull(),
      position: integer().notNull().default(0),
      durationMs: integer().notNull().default(0),
      // Counted from the text of an EPUB; empty for audio and for a text that could not be counted.
      pages: integer(),
   },
   (table) => [index('files_book').on(table.bookId)],
)

const fileId = () =>
   text()
      .notNull()
      .references(() => files.id, { onDelete: 'cascade' })

export const chapters = sqliteTable(
   'chapters',
   {
      id: text().primaryKey(),
      fileId: fileId(),
      startMs: integer().notNull(),
      title: text().notNull(),
      isDraft: integer({ mode: 'boolean' }).notNull(),
   },
   (table) => [index('chapters_file').on(table.fileId)],
)

// Nothing reads or writes bookmarks for now. The table waits for them to come back, with whatever people have saved.
export const bookmarks = sqliteTable(
   'bookmarks',
   {
      id: text().primaryKey(),
      userId: userId(),
      fileId: fileId(),
      ms: integer().notNull(),
      note: text().notNull().default(''),
      createdAt: createdAt(),
   },
   (table) => [index('bookmarks_user').on(table.userId, table.fileId)],
)

export const progress = sqliteTable(
   'progress',
   {
      userId: userId(),
      bookId: bookId(),
      // Empty after the person takes the status off; the position stays.
      status: text({ enum: STATUSES }),
      // The text that opens without a question, when the book has several and the person has asked for that.
      chosenTextId: text().references(() => files.id, { onDelete: 'set null' }),
      lastTextId: text().references(() => files.id, { onDelete: 'set null' }),
      audioFileId: text().references(() => files.id, { onDelete: 'set null' }),
      audioMs: integer(),
      // When the voice came to its place: by itself or after a page. A text the person read earlier follows it.
      audioAt: moment(),
      // How much is read or listened to, from 0 to 1, by the last of the two.
      percent: real().notNull().default(0),
      updatedAt: createdAt(),
      finishedAt: moment(),
   },
   (table) => [primaryKey({ columns: [table.userId, table.bookId] }), index('progress_book').on(table.bookId)],
)

// The last page of a person in each text of a book: two translations share neither pages nor places.
export const textPlaces = sqliteTable(
   'text_places',
   {
      userId: userId(),
      fileId: fileId(),
      cfi: text().notNull(),
      percent: real().notNull(),
      updatedAt: moment().notNull(),
   },
   (table) => [primaryKey({ columns: [table.userId, table.fileId] }), index('text_places_file').on(table.fileId)],
)

// What has happened in a text before a place, told by the model. Nothing of a person is in it: everybody who comes to the
// same chapter reads the same one.
export const recaps = sqliteTable(
   'recaps',
   {
      fileId: fileId(),
      section: integer().notNull(),
      at: real().notNull(),
      length: text({ enum: RECAP_LENGTHS }).notNull(),
      locale: text({ enum: LOCALES }).notNull(),
      text: text().notNull(),
      createdAt: createdAt(),
   },
   (table) => [primaryKey({ columns: [table.fileId, table.section, table.at, table.length, table.locale] })],
)

// The book in the player of the person, the same on every device. The place in it is in progress.
export const players = sqliteTable('players', {
   userId: userId().primaryKey(),
   // Empty after the person closes the player.
   bookId: text().references(() => books.id, { onDelete: 'set null' }),
   speed: real().notNull().default(1),
})

export const positionHistory = sqliteTable(
   'position_history',
   {
      id: integer().primaryKey({ autoIncrement: true }),
      userId: userId(),
      fileId: fileId(),
      ms: integer().notNull(),
      createdAt: createdAt(),
   },
   (table) => [index('position_history_user').on(table.userId, table.fileId)],
)

export const ratings = sqliteTable(
   'ratings',
   {
      userId: userId(),
      bookId: bookId(),
      value: real().notNull(),
   },
   (table) => [primaryKey({ columns: [table.userId, table.bookId] }), index('ratings_book').on(table.bookId)],
)

export const jobs = sqliteTable(
   'jobs',
   {
      id: text().primaryKey(),
      type: text({ enum: ['chapters'] }).notNull(),
      bookId: bookId(),
      status: text({ enum: ['queued', 'running', 'done', 'failed', 'stopped'] })
         .notNull()
         .default('queued'),
      step: text({ enum: ['transcribe', 'chapters'] })
         .notNull()
         .default('transcribe'),
      // Where the step goes on after a stop: the phrase the model reads next.
      cursor: integer().notNull().default(0),
      progress: real().notNull().default(0),
      attempts: integer().notNull().default(0),
      error: text(),
      createdAt: createdAt(),
   },
   (table) => [index('jobs_book').on(table.bookId)],
)

// The transcript. It stays, so a second look for chapters does not listen to the book again.
export const phrases = sqliteTable(
   'phrases',
   {
      fileId: fileId(),
      n: integer().notNull(),
      startMs: integer().notNull(),
      endMs: integer().notNull(),
      text: text().notNull(),
   },
   (table) => [primaryKey({ columns: [table.fileId, table.n] })],
)

// Where a phrase stands in each text of the book: this joins reading and listening. A phrase the text does not have has an
// empty place, which tells that it was looked for.
export const phrasePlaces = sqliteTable(
   'phrase_places',
   {
      textId: fileId(),
      fileId: fileId(),
      n: integer().notNull(),
      section: integer(),
      at: real(),
      percent: real(),
   },
   (table) => [primaryKey({ columns: [table.textId, table.fileId, table.n] })],
)

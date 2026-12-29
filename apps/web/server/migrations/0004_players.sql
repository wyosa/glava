CREATE TABLE `players` (
	`user_id` text PRIMARY KEY NOT NULL,
	`book_id` text,
	`speed` real DEFAULT 1 NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`book_id`) REFERENCES `books`(`id`) ON UPDATE no action ON DELETE set null
);

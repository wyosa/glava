CREATE TABLE `recaps` (
	`file_id` text NOT NULL,
	`section` integer NOT NULL,
	`at` real NOT NULL,
	`length` text NOT NULL,
	`locale` text NOT NULL,
	`text` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`file_id`, `section`, `at`, `length`, `locale`),
	FOREIGN KEY (`file_id`) REFERENCES `files`(`id`) ON UPDATE no action ON DELETE cascade
);

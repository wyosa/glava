CREATE TABLE `phrase_places` (
	`text_id` text NOT NULL,
	`file_id` text NOT NULL,
	`n` integer NOT NULL,
	`section` integer,
	`at` real,
	`percent` real,
	PRIMARY KEY(`text_id`, `file_id`, `n`),
	FOREIGN KEY (`text_id`) REFERENCES `files`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`file_id`) REFERENCES `files`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `text_places` (
	`user_id` text NOT NULL,
	`file_id` text NOT NULL,
	`cfi` text NOT NULL,
	`percent` real NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `file_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`file_id`) REFERENCES `files`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `text_places_file` ON `text_places` (`file_id`);--> statement-breakpoint
ALTER TABLE `files` ADD `title` text;--> statement-breakpoint
ALTER TABLE `progress` ADD `chosen_text_id` text REFERENCES files(id) ON DELETE set null;--> statement-breakpoint
ALTER TABLE `progress` ADD `last_text_id` text REFERENCES files(id) ON DELETE set null;--> statement-breakpoint
ALTER TABLE `progress` ADD `audio_at` integer;--> statement-breakpoint
INSERT INTO `text_places` (`user_id`, `file_id`, `cfi`, `percent`, `updated_at`)
SELECT p.`user_id`, f.`id`, p.`text_cfi`, p.`percent`, p.`updated_at` - (p.`text_section` IS NOT NULL)
FROM `progress` p JOIN `files` f ON f.`book_id` = p.`book_id` AND f.`type` = 'epub'
WHERE p.`text_cfi` IS NOT NULL;--> statement-breakpoint
UPDATE `progress` SET `last_text_id` = (
	SELECT t.`file_id` FROM `text_places` t JOIN `files` f ON f.`id` = t.`file_id`
	WHERE t.`user_id` = `progress`.`user_id` AND f.`book_id` = `progress`.`book_id`
);--> statement-breakpoint
UPDATE `progress` SET `audio_at` = `updated_at` WHERE `audio_file_id` IS NOT NULL;--> statement-breakpoint
INSERT INTO `phrase_places` (`text_id`, `file_id`, `n`, `section`, `at`, `percent`)
SELECT f.`linked_to`, p.`file_id`, p.`n`, p.`text_section`, p.`text_at`, p.`text_percent`
FROM `phrases` p JOIN `files` f ON f.`id` = p.`file_id`
WHERE f.`linked_to` IN (SELECT `id` FROM `files`);

ALTER TABLE `books` ADD `series_number` real;--> statement-breakpoint
ALTER TABLE `files` ADD `linked_to` text;--> statement-breakpoint
ALTER TABLE `phrases` ADD `text_section` integer;--> statement-breakpoint
ALTER TABLE `phrases` ADD `text_at` real;--> statement-breakpoint
ALTER TABLE `phrases` ADD `text_percent` real;--> statement-breakpoint
ALTER TABLE `progress` ADD `text_section` integer;--> statement-breakpoint
ALTER TABLE `progress` ADD `text_at` real;
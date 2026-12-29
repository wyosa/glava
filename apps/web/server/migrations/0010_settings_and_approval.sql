CREATE TABLE `settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`invite_only` integer NOT NULL,
	`needs_approval` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `users` ADD `approved` integer DEFAULT true NOT NULL;
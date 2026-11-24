CREATE TABLE `booking_status_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bookingId` varchar(40) NOT NULL,
	`previousStatus` varchar(40),
	`nextStatus` varchar(40) NOT NULL,
	`changedByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `booking_status_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `order_status_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderId` varchar(40) NOT NULL,
	`previousStatus` varchar(40),
	`nextStatus` varchar(40) NOT NULL,
	`changedByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `order_status_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `media_assets` ADD `storageKey` text;--> statement-breakpoint
ALTER TABLE `media_assets` ADD `usageSection` varchar(120);--> statement-breakpoint
ALTER TABLE `media_assets` ADD `productId` int;--> statement-breakpoint
ALTER TABLE `products` ADD `shortDescriptionAr` text;--> statement-breakpoint
ALTER TABLE `products` ADD `shortDescriptionEn` text;--> statement-breakpoint
ALTER TABLE `products` ADD `fullDescriptionAr` text;--> statement-breakpoint
ALTER TABLE `products` ADD `fullDescriptionEn` text;--> statement-breakpoint
ALTER TABLE `products` ADD `isPublished` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `sortOrder` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `sizesJson` text;--> statement-breakpoint
ALTER TABLE `products` ADD `extrasJson` text;--> statement-breakpoint
ALTER TABLE `products` ADD `updatedAt` timestamp DEFAULT (now()) NOT NULL ON UPDATE CURRENT_TIMESTAMP;--> statement-breakpoint
ALTER TABLE `booking_status_history` ADD CONSTRAINT `booking_status_history_bookingId_bookings_id_fk` FOREIGN KEY (`bookingId`) REFERENCES `bookings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `booking_status_history` ADD CONSTRAINT `booking_status_history_changedByUserId_users_id_fk` FOREIGN KEY (`changedByUserId`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_status_history` ADD CONSTRAINT `order_status_history_orderId_orders_id_fk` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_status_history` ADD CONSTRAINT `order_status_history_changedByUserId_users_id_fk` FOREIGN KEY (`changedByUserId`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_assets` ADD CONSTRAINT `media_assets_productId_products_id_fk` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE set null ON UPDATE no action;
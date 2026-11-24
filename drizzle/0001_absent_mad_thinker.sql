ALTER TABLE `bookings` ADD `idempotencyKey` varchar(80);--> statement-breakpoint
ALTER TABLE `orders` ADD `idempotencyKey` varchar(80);--> statement-breakpoint
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_idempotency_unique` UNIQUE(`idempotencyKey`);--> statement-breakpoint
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_phone_slot_unique` UNIQUE(`phone`,`visitDate`,`visitTime`);--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_idempotency_unique` UNIQUE(`idempotencyKey`);--> statement-breakpoint
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_orderId_orders_id_fk` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_productId_products_id_fk` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;
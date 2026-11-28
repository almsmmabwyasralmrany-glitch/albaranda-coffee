CREATE TABLE `bookings` (
	`id` varchar(40) NOT NULL,
	`userId` int,
	`customerName` varchar(160) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`visitDate` varchar(20) NOT NULL,
	`visitTime` varchar(10) NOT NULL,
	`guests` int NOT NULL,
	`seating` varchar(80) NOT NULL,
	`notes` text,
	`status` enum('new','confirmed','completed','cancelled') NOT NULL DEFAULT 'new',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `bookings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `order_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderId` varchar(40) NOT NULL,
	`productId` int,
	`productName` varchar(255) NOT NULL,
	`size` varchar(80) NOT NULL,
	`extras` text,
	`quantity` int NOT NULL,
	`unitPrice` int NOT NULL,
	CONSTRAINT `order_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` varchar(40) NOT NULL,
	`userId` int,
	`customerName` varchar(160) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`fulfillment` varchar(80) NOT NULL,
	`notes` text,
	`total` int NOT NULL,
	`status` enum('new','confirmed','completed','cancelled') NOT NULL DEFAULT 'new',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `orders_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(120) NOT NULL,
	`nameAr` varchar(255) NOT NULL,
	`nameEn` varchar(255) NOT NULL,
	`descriptionAr` text,
	`descriptionEn` text,
	`category` varchar(80) NOT NULL,
	`price` int NOT NULL,
	`imageUrl` text,
	`isAvailable` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `products_id` PRIMARY KEY(`id`),
	CONSTRAINT `products_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`openId` varchar(64) NOT NULL,
	`name` text,
	`email` varchar(320),
	`loginMethod` varchar(64),
	`role` enum('user','admin') NOT NULL DEFAULT 'user',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`lastSignedIn` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_openId_unique` UNIQUE(`openId`)
);

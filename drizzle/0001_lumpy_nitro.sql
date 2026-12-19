CREATE TABLE `auto_trials` (
	`id` varchar(80) NOT NULL,
	`orderId` varchar(80) NOT NULL,
	`deviceId` varchar(80) NOT NULL,
	`trial` text NOT NULL,
	`code` text NOT NULL,
	`status` enum('ACTIVE','SUSPENDED','STOPPED') NOT NULL DEFAULT 'ACTIVE',
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `auto_trials_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `market_deal_templates` (
	`id` varchar(80) NOT NULL,
	`dealName` varchar(120) NOT NULL,
	`price` int NOT NULL,
	`days` int NOT NULL,
	`protocol` enum('VLESS','TROJAN','JSON') NOT NULL,
	`config` text NOT NULL,
	`enabled` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `market_deal_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `market_settings` (
	`id` int NOT NULL,
	`autoApproveFormatValid` int NOT NULL DEFAULT 0,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `market_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `online_orders` (
	`id` varchar(80) NOT NULL,
	`name` varchar(120) NOT NULL,
	`code` varchar(160) NOT NULL,
	`paymentMethod` enum('Airtime','1Voucher','OTT Voucher') NOT NULL,
	`recipientNumber` varchar(32) NOT NULL,
	`deviceId` varchar(80) NOT NULL,
	`phone` varchar(32) NOT NULL,
	`dealName` varchar(120) NOT NULL,
	`price` int NOT NULL,
	`days` int NOT NULL,
	`status` enum('PENDING','VERIFIED','REJECTED') NOT NULL DEFAULT 'PENDING',
	`fulfillmentStatus` enum('WAITING_VERIFICATION','FULFILLED','FAILED') NOT NULL DEFAULT 'WAITING_VERIFICATION',
	`verifiedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `online_orders_id` PRIMARY KEY(`id`)
);

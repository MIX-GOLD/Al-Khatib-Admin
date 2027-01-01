CREATE TABLE `family_tree_state` (
	`treeId` varchar(64) NOT NULL,
	`draftData` json NOT NULL,
	`publishedData` json NOT NULL,
	`draftVersion` int NOT NULL DEFAULT 1,
	`publishedVersion` int NOT NULL DEFAULT 1,
	`updatedBy` varchar(64) NOT NULL,
	`publishedAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `family_tree_state_treeId` PRIMARY KEY(`treeId`)
);

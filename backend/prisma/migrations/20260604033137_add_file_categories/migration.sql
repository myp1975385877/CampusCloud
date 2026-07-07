-- AlterTable
ALTER TABLE `files` ADD COLUMN `archived` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `categoryId` VARCHAR(191) NULL,
    ADD COLUMN `description` TEXT NULL,
    ADD COLUMN `storagePath` VARCHAR(191) NULL,
    ADD COLUMN `term` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `file_categories` (
    `id` VARCHAR(191) NOT NULL,
    `organizationId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `isArchive` BOOLEAN NOT NULL DEFAULT false,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `file_categories_organizationId_idx`(`organizationId`),
    UNIQUE INDEX `file_categories_organizationId_name_key`(`organizationId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `files_categoryId_idx` ON `files`(`categoryId`);

-- AddForeignKey
ALTER TABLE `file_categories` ADD CONSTRAINT `file_categories_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `files` ADD CONSTRAINT `files_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `file_categories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

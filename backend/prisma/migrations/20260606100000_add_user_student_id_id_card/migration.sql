-- AlterTable
ALTER TABLE `users` ADD COLUMN `student_id` VARCHAR(191) NULL,
    ADD COLUMN `id_card` VARCHAR(191) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `users_schoolId_student_id_key` ON `users`(`schoolId`, `student_id`);

-- CreateTable
CREATE TABLE `assessment_cycles` (
    `id` VARCHAR(191) NOT NULL,
    `school_id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `academic_year` VARCHAR(191) NOT NULL,
    `start_date` DATETIME(3) NOT NULL,
    `end_date` DATETIME(3) NOT NULL,
    `status` ENUM('DRAFT', 'ACTIVE', 'CLOSED', 'PUBLISHED') NOT NULL DEFAULT 'DRAFT',
    `published_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `assessment_cycles_school_id_idx`(`school_id`),
    INDEX `assessment_cycles_school_id_status_idx`(`school_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_submissions` (
    `id` VARCHAR(191) NOT NULL,
    `cycle_id` VARCHAR(191) NOT NULL,
    `organization_id` VARCHAR(191) NOT NULL,
    `target_type` ENUM('ORGANIZATION', 'DEPARTMENT', 'CADRE', 'ADVISOR') NOT NULL DEFAULT 'ORGANIZATION',
    `target_member_id` VARCHAR(191) NULL,
    `status` ENUM('DRAFT', 'SELF_SUBMITTED', 'COLLEGE_REVIEWED', 'SCHOOL_CONFIRMED', 'PUBLISHED') NOT NULL DEFAULT 'DRAFT',
    `summary` TEXT NULL,
    `auto_score` DOUBLE NULL,
    `manual_finance_score` DOUBLE NULL DEFAULT 0,
    `review_adjust_score` DOUBLE NULL DEFAULT 0,
    `final_score` DOUBLE NULL,
    `grade` ENUM('EXCELLENT', 'GOOD', 'QUALIFIED', 'UNQUALIFIED') NULL,
    `rank` INTEGER NULL,
    `metrics_snapshot` JSON NULL,
    `score_breakdown` JSON NULL,
    `college_comment` TEXT NULL,
    `school_comment` TEXT NULL,
    `submitted_at` DATETIME(3) NULL,
    `college_reviewed_at` DATETIME(3) NULL,
    `school_confirmed_at` DATETIME(3) NULL,
    `published_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `assessment_submissions_cycle_id_idx`(`cycle_id`),
    INDEX `assessment_submissions_organization_id_idx`(`organization_id`),
    INDEX `assessment_submissions_cycle_id_status_idx`(`cycle_id`, `status`),
    UNIQUE INDEX `assessment_sub_cycle_org_target`(`cycle_id`, `organization_id`, `target_type`, `target_member_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_awards` (
    `id` VARCHAR(191) NOT NULL,
    `submission_id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `level` ENUM('SCHOOL', 'PROVINCIAL', 'NATIONAL') NOT NULL,
    `attachment_url` VARCHAR(191) NULL,
    `description` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `assessment_awards_submission_id_idx`(`submission_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_review_logs` (
    `id` VARCHAR(191) NOT NULL,
    `submission_id` VARCHAR(191) NOT NULL,
    `step` VARCHAR(191) NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `comment` TEXT NULL,
    `reviewer_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `assessment_review_logs_submission_id_idx`(`submission_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `assessment_cycles` ADD CONSTRAINT `assessment_cycles_school_id_fkey` FOREIGN KEY (`school_id`) REFERENCES `schools`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `assessment_submissions` ADD CONSTRAINT `assessment_submissions_cycle_id_fkey` FOREIGN KEY (`cycle_id`) REFERENCES `assessment_cycles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `assessment_submissions` ADD CONSTRAINT `assessment_submissions_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `assessment_awards` ADD CONSTRAINT `assessment_awards_submission_id_fkey` FOREIGN KEY (`submission_id`) REFERENCES `assessment_submissions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `assessment_review_logs` ADD CONSTRAINT `assessment_review_logs_submission_id_fkey` FOREIGN KEY (`submission_id`) REFERENCES `assessment_submissions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `assessment_review_logs` ADD CONSTRAINT `assessment_review_logs_reviewer_id_fkey` FOREIGN KEY (`reviewer_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

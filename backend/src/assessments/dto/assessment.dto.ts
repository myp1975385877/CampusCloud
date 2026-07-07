import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import {
  AssessmentAwardLevel,
  AssessmentCycleStatus,
} from '@prisma/client';

export class CreateAssessmentCycleDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  academicYear: string;

  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;
}

export class UpdateAssessmentCycleDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsEnum(AssessmentCycleStatus)
  status?: AssessmentCycleStatus;
}

export class UpdateOrgSubmissionDto {
  @IsOptional()
  @IsString()
  summary?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(5)
  manualFinanceScore?: number;
}

export class ReviewSubmissionDto {
  @IsOptional()
  @IsString()
  comment?: string;

  @IsOptional()
  @IsNumber()
  @Min(-10)
  @Max(10)
  reviewAdjustScore?: number;
}

export class CreateAwardDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsEnum(AssessmentAwardLevel)
  level: AssessmentAwardLevel;

  @IsOptional()
  @IsString()
  attachmentUrl?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

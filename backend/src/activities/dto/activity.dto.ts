import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { ActivityStatus, RegistrationStatus } from '@prisma/client';

export class CreateActivityDto {
  @IsUUID()
  organizationId: string;

  @IsUUID()
  schoolId: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  cover?: string;

  @IsDateString()
  startTime: string;

  @IsDateString()
  endTime: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxParticipants?: number;

  @IsOptional()
  @IsEnum(ActivityStatus)
  status?: ActivityStatus;
}

export class UpdateActivityDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  cover?: string;

  @IsOptional()
  @IsDateString()
  startTime?: string;

  @IsOptional()
  @IsDateString()
  endTime?: string;

  @IsOptional()
  @IsInt()
  maxParticipants?: number;

  @IsOptional()
  @IsEnum(ActivityStatus)
  status?: ActivityStatus;
}

export class RegisterActivityDto {
  @IsUUID()
  activityId: string;
}

export class LeaveRequestDto {
  @IsString()
  @IsNotEmpty()
  leaveReason: string;
}

export class UpdateRegistrationDto {
  @IsEnum(RegistrationStatus)
  status: RegistrationStatus;
}

export class CheckInScanDto {
  @IsString()
  @IsNotEmpty()
  token: string;
}

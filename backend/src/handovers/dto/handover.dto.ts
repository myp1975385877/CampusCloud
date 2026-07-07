import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateHandoverDto {
  @IsUUID()
  organizationId: string;

  @IsString()
  @IsNotEmpty()
  fromTerm: string;

  @IsString()
  @IsNotEmpty()
  toTerm: string;

  @IsOptional()
  @IsString()
  summary?: string;
}

export class CompleteHandoverDto {
  @IsOptional()
  @IsString()
  summary?: string;

  @IsOptional()
  @IsBoolean()
  archiveFiles?: boolean;
}

export class CadrePromotionDto {
  @IsUUID()
  memberId: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsString()
  position?: string;

  @IsOptional()
  @IsString()
  department?: string;
}

export class HandoverSuccessionDto {
  @IsUUID()
  outgoingMemberId: string;

  @IsOptional()
  @IsUUID()
  incomingMemberId?: string;

  /** 离任且不留任（职务空缺） */
  @IsOptional()
  @IsBoolean()
  vacate?: boolean;
}

export class ExecuteHandoverDto {
  @IsUUID()
  organizationId: string;

  @IsString()
  @IsNotEmpty()
  fromTerm: string;

  @IsString()
  @IsNotEmpty()
  toTerm: string;

  @IsOptional()
  @IsString()
  summary?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  retireMemberIds?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CadrePromotionDto)
  promotions?: CadrePromotionDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HandoverSuccessionDto)
  successions?: HandoverSuccessionDto[];

  @IsOptional()
  @IsBoolean()
  archiveFiles?: boolean;
}

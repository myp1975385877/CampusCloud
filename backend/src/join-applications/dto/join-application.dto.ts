import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class SubmitJoinApplicationDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  grade?: string;

  @IsOptional()
  @IsString()
  message?: string;
}

export class PublicJoinApplicationDto extends SubmitJoinApplicationDto {
  @IsUUID()
  schoolId: string;

  @IsString()
  @IsNotEmpty()
  slug: string;
}

export class ReviewJoinApplicationDto {
  @IsOptional()
  @IsString()
  reviewNote?: string;
}

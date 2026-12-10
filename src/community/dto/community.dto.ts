import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { ReactionType } from '@prisma/client';

export class CreatePostDto {
  @IsString() @MinLength(1) @MaxLength(2000) content: string;
}

export class CreateCommentDto {
  @IsString() @MinLength(1) @MaxLength(500) content: string;
}

export class ReactDto {
  @IsEnum(ReactionType) reactionType: ReactionType;
}

export class CreateReportDto {
  @IsString() targetType: 'POST' | 'COMMENT' | 'USER' | 'EVENT';
  @IsUUID() targetId: string;
  @IsString() @MinLength(3) @MaxLength(100) reason: string;
  @IsOptional() @IsString() @MaxLength(500) details?: string;
}

export class CreateFanGroupDto {
  @IsString() @MinLength(2) @MaxLength(150) name: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
}

export class CreatePredictionDto {
  @IsUUID() matchId: string;
  @IsString() predictedHomeScore: number;
  @IsString() predictedAwayScore: number;
}

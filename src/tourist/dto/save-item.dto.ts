import { IsIn, IsString, IsUUID } from 'class-validator';

export class SaveItemDto {
    @IsIn(['destination', 'hotel', 'restaurant', 'tour_guide', 'event', 'business'])
    itemType: string;

    @IsUUID()
    itemId: string;
}
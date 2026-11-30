import { IsArray, IsBoolean, IsNumberString, IsOptional, IsString, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class RoomInputDto {
  @IsString()
  roomNo!: string;

  @IsOptional()
  @IsString()
  floor?: string;

  @IsOptional()
  capacity?: number;
}

export class CreateMessDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  nameBn?: string;

  @IsOptional()
  @IsString()
  division?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsString()
  area?: string;

  @IsString()
  address!: string;

  @IsOptional()
  @IsString()
  messType?: string;

  @IsOptional()
  @IsNumberString()
  monthlyRentPerSeat?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RoomInputDto)
  rooms?: RoomInputDto[];
}

export class JoinMessDto {
  @IsString()
  code!: string;
}

export class UpdateMemberStatusDto {
  @IsString()
  status!: 'ACTIVE' | 'INACTIVE' | 'REJECTED';

  @IsOptional()
  @IsString()
  role?: 'MESS_MANAGER' | 'MEAL_MANAGER' | 'MESS_MEMBER';

  @IsOptional()
  @IsString()
  seatId?: string;
}

export class UpdateMealSettingsDto {
  @IsOptional()
  @IsNumberString()
  breakfastWeight?: string;

  @IsOptional()
  @IsNumberString()
  lunchWeight?: string;

  @IsOptional()
  @IsNumberString()
  dinnerWeight?: string;

  @IsOptional()
  @IsString()
  breakfastDeadline?: string;

  @IsOptional()
  @IsString()
  lunchDeadline?: string;

  @IsOptional()
  @IsString()
  dinnerDeadline?: string;

  @IsOptional()
  @IsBoolean()
  autoMealOn?: boolean;

  @IsOptional()
  @IsBoolean()
  allowGuestMeals?: boolean;

  @IsOptional()
  @IsString()
  sharedExpenseMode?: 'EQUAL' | 'BY_MEALS';

  @IsOptional()
  @IsNumberString()
  fixedMonthlyBudget?: string;

  @IsOptional()
  @IsString()
  nextDayCutoffTime?: string;

  @IsOptional()
  earlyMonthDays?: number;

  @IsOptional()
  earlyMonthDepositPct?: number;
}

import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MessRoles } from '../common/decorators/roles.decorator';
import { MealsService } from './meals.service';

@ApiTags('Meals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('messes/:messId/meals')
export class MealsController {
  constructor(private mealsService: MealsService) {}

  @Get()
  getDailyMeals(@Param('messId') messId: string, @Query('date') date: string) {
    const today = new Date().toISOString().slice(0, 10);
    return this.mealsService.getDailyMeals(messId, date || today);
  }

  @Post('toggle')
  toggleOwnMeal(
    @Param('messId') messId: string,
    @CurrentUser('id') userId: string,
    @Body()
    body: {
      date: string;
      breakfast?: boolean;
      lunch?: boolean;
      dinner?: boolean;
      guestBreakfast?: number;
      guestLunch?: number;
      guestDinner?: number;
    },
  ) {
    return this.mealsService.toggleOwnMeal(messId, userId, body);
  }

  @Patch(':memberId')
  @MessRoles('MESS_MANAGER', 'MEAL_MANAGER')
  managerCorrectMeal(
    @Param('messId') messId: string,
    @Param('memberId') memberId: string,
    @CurrentUser('id') actorId: string,
    @Body()
    body: {
      date: string;
      breakfast: boolean;
      lunch: boolean;
      dinner: boolean;
      guestBreakfast?: number;
      guestLunch?: number;
      guestDinner?: number;
      reason: string;
    },
  ) {
    return this.mealsService.managerCorrectMeal(messId, actorId, memberId, body);
  }

  @Get('corrections')
  getCorrections(@Param('messId') messId: string) {
    return this.mealsService.getCorrections(messId);
  }
}

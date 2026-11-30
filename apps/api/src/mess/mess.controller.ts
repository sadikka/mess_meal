import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MessRoles } from '../common/decorators/roles.decorator';
import { MessService } from './mess.service';
import {
  CreateMessDto,
  JoinMessDto,
  UpdateMealSettingsDto,
  UpdateMemberStatusDto,
} from './dto/mess.dto';

@ApiTags('Mess')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('messes')
export class MessController {
  constructor(private messService: MessService) {}

  @Post()
  createMess(@CurrentUser('id') userId: string, @Body() dto: CreateMessDto) {
    return this.messService.createMess(userId, dto);
  }

  @Post('join')
  joinMess(@CurrentUser('id') userId: string, @Body() dto: JoinMessDto) {
    return this.messService.joinMessByCode(userId, dto);
  }

  @Get(':messId')
  getMess(@Param('messId') messId: string) {
    return this.messService.getMessOverview(messId);
  }

  @Get(':messId/members')
  listMembers(@Param('messId') messId: string) {
    return this.messService.listMembers(messId);
  }

  @Patch(':messId/members/:memberId')
  @MessRoles('MESS_MANAGER')
  updateMember(
    @Param('messId') messId: string,
    @Param('memberId') memberId: string,
    @CurrentUser('id') actorId: string,
    @Body() dto: UpdateMemberStatusDto,
  ) {
    return this.messService.updateMember(messId, memberId, actorId, dto);
  }

  @Post(':messId/invitations')
  @MessRoles('MESS_MANAGER')
  createInvitation(@Param('messId') messId: string) {
    return this.messService.createInvitation(messId);
  }

  @Patch(':messId/settings')
  @MessRoles('MESS_MANAGER')
  updateSettings(
    @Param('messId') messId: string,
    @CurrentUser('id') actorId: string,
    @Body() dto: UpdateMealSettingsDto,
  ) {
    return this.messService.updateMealSettings(messId, actorId, dto);
  }
}

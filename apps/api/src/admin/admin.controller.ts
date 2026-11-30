import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { PlatformRoles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AdminService } from './admin.service';

@ApiTags('Super Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@PlatformRoles('SUPER_ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private adminService: AdminService) {}

  @Get('overview')
  getOverview() {
    return this.adminService.getPlatformOverview();
  }

  @Get('messes')
  listMesses(@Query('search') search?: string, @Query('division') division?: string) {
    return this.adminService.listAllMesses(search, division);
  }

  @Patch('messes/:messId')
  updateMess(
    @Param('messId') messId: string,
    @CurrentUser('id') actorId: string,
    @Body() body: { status?: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE'; subscriptionTier?: 'BASIC' | 'STANDARD' | 'PREMIUM' },
  ) {
    return this.adminService.updateMessStatus(messId, actorId, body);
  }

  @Get('subscriptions')
  listSubscriptions() {
    return this.adminService.listSubscriptions();
  }

  @Get('users')
  listUsers() {
    return this.adminService.listUsers();
  }

  @Get('health')
  getHealth() {
    return this.adminService.getSystemHealth();
  }

  @Post('messes/:messId/invitations')
  createMessInvitation(@Param('messId') messId: string) {
    return this.adminService.createMessInvitation(messId);
  }
}

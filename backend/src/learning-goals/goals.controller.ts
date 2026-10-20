import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Module,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AuthModule } from '../auth/auth.controller';
import { SessionGuard, AuthRequest } from '../common/http';
import { GoalsService } from './goals.service';
import { CreateGoalDto, UpdateGoalDto, JournalDto } from './goals.dto';
@ApiTags('Learning Goals')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('goals')
export class GoalsController {
  constructor(private readonly goals: GoalsService) {}
  @Get()
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['active', 'completed', 'archived'],
  })
  list(@Req() r: AuthRequest, @Query('status') status?: string) {
    return this.goals.list(r.user.id, r.user.timezone, status);
  }
  @Post() create(@Req() r: AuthRequest, @Body() dto: CreateGoalDto) {
    return this.goals.create(r.user.id, dto, r.user.timezone);
  }
  @Get(':id') async get(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.goals.serialize(
      await this.goals.owned(r.user.id, id),
      r.user.timezone,
    );
  }
  @Patch(':id') update(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateGoalDto,
  ) {
    return this.goals.update(r.user.id, id, dto, r.user.timezone);
  }
  @Delete(':id') @HttpCode(204) remove(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.goals.remove(r.user.id, id);
  }
  @Get(':id/entries')
  @ApiQuery({ name: 'from', required: true, type: String })
  @ApiQuery({ name: 'to', required: true, type: String })
  entries(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    return this.goals.entries(r.user.id, id, from, to);
  }
  @Put(':id/checkins/:date') checkIn(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') date: string,
  ) {
    return this.goals.entry(r.user.id, id, date, r.user.timezone, {
      checkedIn: true,
    });
  }
  @Delete(':id/checkins/:date') @HttpCode(200) removeCheckIn(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') date: string,
  ) {
    return this.goals.entry(r.user.id, id, date, r.user.timezone, {
      checkedIn: false,
    });
  }
  @Patch(':id/journal/:date') journal(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') date: string,
    @Body() dto: JournalDto,
  ) {
    return this.goals.entry(r.user.id, id, date, r.user.timezone, dto);
  }
}
@Module({
  imports: [AuthModule],
  controllers: [GoalsController],
  providers: [GoalsService],
})
export class GoalsModule {}

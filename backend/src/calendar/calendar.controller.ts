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
import {
  ApiCookieAuth,
  ApiQuery,
  ApiTags,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { WeeklyEventDto } from './weekly-event.dto';
import { SessionGuard, AuthRequest } from '../common/http';
import { AuthModule } from '../auth/auth.controller';
import { CalendarService } from './calendar.service';
import { EventDto, UpdateEventDto, ExceptionDto } from './calendar.dto';
import { RegistrationLifecycleModule } from '../registration-plans/lifecycle.service';
@ApiTags('Calendar')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('events')
export class CalendarController {
  constructor(private readonly service: CalendarService) {}
  @Get()
  @ApiQuery({
    name: 'from',
    type: String,
  })
  @ApiQuery({ name: 'to', type: String })
  list(
    @Req() r: AuthRequest,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    return this.service.list(r.user.id, from, to);
  }
  @Post() create(@Req() r: AuthRequest, @Body() dto: EventDto) {
    return this.service.create(r.user.id, r.user.timezone, dto);
  }
  @Post('week')
  @ApiCreatedResponse({
    description:
      'Atomic idempotent batch of independent dated events. No recurrence is created.',
    schema: {
      type: 'object',
      required: ['items'],
      properties: {
        items: {
          type: 'array',
          items: { type: 'object', additionalProperties: true },
        },
      },
    },
  })
  createWeek(@Req() r: AuthRequest, @Body() dto: WeeklyEventDto) {
    return this.service.createWeek(r.user.id, r.user.timezone, dto);
  }
  @Get(':id') get(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.owned(r.user.id, id);
  }
  @Patch(':id') update(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEventDto,
  ) {
    return this.service.update(r.user.id, id, dto);
  }
  @Delete(':id') @HttpCode(204) remove(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.remove(r.user.id, id);
  }
  @Put(':id/exceptions/:date') exception(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') date: string,
    @Body() dto: ExceptionDto,
  ) {
    return this.service.exception(r.user.id, id, date, dto);
  }
  @Delete(':id/exceptions/:date') @HttpCode(204) restore(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') date: string,
  ) {
    return this.service.restore(r.user.id, id, date);
  }
}
@Module({
  imports: [AuthModule, RegistrationLifecycleModule],
  controllers: [CalendarController],
  providers: [CalendarService],
  exports: [CalendarService],
})
export class CalendarModule {}

import { Controller, Get, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaModule, PrismaService } from './prisma/prisma.service';
import { AuthModule } from './auth/auth.controller';
import { GoalsModule } from './learning-goals/goals.controller';
import { CalendarModule } from './calendar/calendar.controller';
import { AcademicModule } from './academic/academic.controller';
import { PlansModule } from './registration-plans/plans.controller';
import { CatalogModule } from './course-catalog/catalog.controller';
import { PersonalWorkspaceModule } from './academic/personal-workspace.controller';
import { CurriculumModule } from './curricula/curriculum.controller';
@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}
  @Get() async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  }
}
@Module({
  imports: [
    PrismaModule,
    AuthModule,
    GoalsModule,
    CalendarModule,
    AcademicModule,
    PlansModule,
    CatalogModule,
    PersonalWorkspaceModule,
    CurriculumModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}

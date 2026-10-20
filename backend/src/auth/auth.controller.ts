import {
  Body,
  Controller,
  Get,
  HttpCode,
  Module,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { AuthRequest, SessionGuard } from '../common/http';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto, ProfileDto } from './auth.dto';
@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('register')
  @ApiOperation({
    summary: 'Register; creates an HttpOnly session and returns a CSRF token',
  })
  register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.register(dto, res);
  }
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    return this.auth.login(dto, res);
  }
  @Get('session')
  @UseGuards(SessionGuard)
  @ApiCookieAuth()
  session(@Req() req: AuthRequest) {
    return {
      user: this.auth.publicUser(req.user),
      csrfToken: req.session.csrfToken,
    };
  }
  @Post('logout')
  @HttpCode(204)
  @UseGuards(SessionGuard)
  @ApiCookieAuth()
  async logout(
    @Req() req: AuthRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.logout(req, res);
  }
}
@ApiTags('Profile')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('users/me')
export class ProfileController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}
  @Get() me(@Req() req: AuthRequest) {
    return this.auth.publicUser(req.user);
  }
  @Patch() async update(@Req() req: AuthRequest, @Body() dto: ProfileDto) {
    return this.auth.publicUser(
      await this.prisma.user.update({
        where: { id: req.user.id },
        data: {
          ...(dto.displayName !== undefined
            ? { displayName: dto.displayName.trim() }
            : {}),
          ...(dto.timezone ? { timezone: dto.timezone } : {}),
        },
      }),
    );
  }
}
@Module({
  controllers: [AuthController, ProfileController],
  providers: [AuthService, SessionGuard],
  exports: [AuthService, SessionGuard],
})
export class AuthModule {}

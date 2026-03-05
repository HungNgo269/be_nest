import { applyDecorators, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';

export const Authenticated = () =>
  applyDecorators(ApiBearerAuth(), UseGuards(JwtAuthGuard));

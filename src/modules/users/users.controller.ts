import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import type { RequestWithUser } from '../auth/interface/request.interface';
import { UpsertUserBioDto } from './dto/upsert-user-bio.dto';
import { Authenticated } from 'src/common/decorators/authenticated.decorator';
import { OwnerProtected } from 'src/common/decorators/owner-protected.decorator';

@ApiTags('Users')
@SkipThrottle()
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(UsersController.name);
  }
  @SkipThrottle({ default: false })
  @Get()
  @ApiOperation({ summary: 'Get all users' })
  @ApiResponse({ status: 200, description: 'Return all users' })
  @ApiQuery({
    name: 'gender',
    required: false,
    enum: ['MALE', 'FEMALE'],
    description: 'Filter by gender',
  })
  findAll(@Query('gender') gender?: 'MALE' | 'FEMALE') {
    this.logger.log(`GET /users${gender ? `?gender=${gender}` : ''}`);
    return this.usersService.findAll(gender);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'Return current user profile' })
  findMe(@Req() req: RequestWithUser) {
    return this.usersService.findOne(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me/profile')
  @ApiOperation({ summary: 'Get current user profile with paginated posts' })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Page number (default 1)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Page size (default 5, max 20)',
  })
  @ApiResponse({
    status: 200,
    description: 'Return current user profile and paginated posts',
  })
  findMyProfile(
    @Req() req: RequestWithUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage = Number.parseInt(page ?? '1', 10);
    const parsedLimit = Number.parseInt(limit ?? '5', 10);
    return this.usersService.findProfileWithPosts(req.user.userId, {
      page: Number.isFinite(parsedPage) ? parsedPage : 1,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : 5,
      viewerId: req.user.userId,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me')
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiResponse({ status: 200, description: 'Current user updated' })
  updateMe(
    @Req() req: RequestWithUser,
    @Body(ValidationPipe) userUpdate: UpdateUserDto,
  ) {
    return this.usersService.update(req.user.userId, userUpdate);
  }

  @Authenticated()
  @OwnerProtected('user', 'id')
  @Post(':id/bio')
  @ApiOperation({ summary: 'Create bio for user (owner only)' })
  @ApiResponse({ status: 201, description: 'Bio created' })
  createBio(
    @Param('id') id: string,
    @Body(ValidationPipe) payload: UpsertUserBioDto,
  ) {
    return this.usersService.createBio(id, payload);
  }

  @Authenticated()
  @OwnerProtected('user', 'id')
  @Get(':id/bio')
  @ApiOperation({ summary: 'Get bio for user (owner only)' })
  @ApiResponse({ status: 200, description: 'Return user bio' })
  findBio(@Param('id') id: string) {
    return this.usersService.findBio(id);
  }

  @Authenticated()
  @OwnerProtected('user', 'id')
  @Patch(':id/bio')
  @ApiOperation({ summary: 'Update bio for user (owner only)' })
  @ApiResponse({ status: 200, description: 'Bio updated' })
  updateBio(
    @Param('id') id: string,
    @Body(ValidationPipe) payload: UpsertUserBioDto,
  ) {
    return this.usersService.updateBio(id, payload);
  }

  @Authenticated()
  @OwnerProtected('user', 'id')
  @Delete(':id/bio')
  @ApiOperation({ summary: 'Delete bio for user (owner only)' })
  @ApiResponse({ status: 200, description: 'Bio deleted' })
  deleteBio(@Param('id') id: string) {
    return this.usersService.deleteBio(id);
  }

  @Throttle({ short: { ttl: 1000, limit: 3 } })
  @ApiOperation({ summary: 'Get user by id' })
  @ApiResponse({ status: 200, description: 'Return user by id' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Get(':id/profile')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Get user profile with paginated posts' })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Page number (default 1)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Page size (default 5, max 20)',
  })
  @ApiResponse({
    status: 200,
    description: 'Return user profile and paginated posts',
  })
  findUserProfile(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage = Number.parseInt(page ?? '1', 10);
    const parsedLimit = Number.parseInt(limit ?? '5', 10);
    return this.usersService.findProfileWithPosts(id, {
      page: Number.isFinite(parsedPage) ? parsedPage : 1,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : 5,
      viewerId: req.user?.userId,
    });
  }

  @ApiOperation({ summary: 'Create user' })
  @ApiResponse({ status: 201, description: 'User created' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Body(ValidationPipe) createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @ApiOperation({ summary: 'Update user' })
  @ApiResponse({ status: 200, description: 'User updated' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(ValidationPipe) userUpdate: UpdateUserDto,
  ) {
    return this.usersService.update(id, userUpdate);
  }
  @ApiOperation({ summary: 'Delete user' })
  @ApiResponse({ status: 200, description: 'User deleted' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.usersService.delete(id);
  }
}

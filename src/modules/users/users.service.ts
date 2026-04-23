import { Injectable } from '@nestjs/common';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { UsersCommandService } from './users.command.service';
import { UsersQueryService } from './users.query.service';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserProfileFeedParams } from './interface/user.apiInterface';

@Injectable()
export class UsersService {
  constructor(
    private readonly usersQueryService: UsersQueryService,
    private readonly usersCommandService: UsersCommandService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(UsersService.name);
  }

  create(userDto: Parameters<UsersCommandService['create']>[0]) {
    this.logger.log('Creating user');
    return this.usersCommandService.create(userDto);
  }

  findAll(genderInput?: string) {
    this.logger.log('Finding users');
    return this.usersQueryService.findAll(genderInput);
  }

  findOne(id: string) {
    this.logger.log(`Finding user ${id}`);
    return this.usersQueryService.findOne(id);
  }

  update(id: string, updatedUser: UpdateUserDto) {
    this.logger.log(`Updating user ${id}`);
    return this.usersCommandService.update(id, updatedUser);
  }

  updateProfileInfo(id: string, profile: UpdateMyProfileDto) {
    this.logger.log(`Updating user profile ${id}`);
    return this.usersCommandService.updateProfileInfo(id, profile);
  }

  updateAvatar(id: string, avatar: { buffer: Buffer; mimetype: string }) {
    this.logger.log(`Updating avatar for user ${id}`);
    return this.usersCommandService.updateAvatar(id, avatar);
  }

  deleteAvatar(id: string) {
    this.logger.log(`Deleting avatar for user ${id}`);
    return this.usersCommandService.deleteAvatar(id);
  }

  delete(id: string) {
    this.logger.log(`Deleting user ${id}`);
    return this.usersCommandService.delete(id);
  }

  findProfileWithPosts(userId: string, params?: UserProfileFeedParams) {
    this.logger.log(`Finding profile with posts for ${userId}`);
    return this.usersQueryService.findProfileWithPosts(userId, params);
  }
}

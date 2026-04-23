import { Injectable, NotFoundException } from '@nestjs/common';
import { User } from '@prisma/client';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { BackendCacheService } from '../cache/backend-cache.service';
import { SearchSyncService } from '../search-sync/search-sync.service';
import { StorageService } from '../storage/storage.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersCommandService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly storageService: StorageService,
    private readonly searchSyncService: SearchSyncService,
    private readonly backendCache: BackendCacheService,
  ) {}

  async create(userDto: CreateUserDto): Promise<User> {
    const id = this.snowflake.generate().toString();

    const created = await this.database.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          id,
          ...userDto,
        },
      });

      await this.searchSyncService.enqueueUserUpsert(tx, {
        id: user.id,
        name: user.name,
        handle: user.handle,
        bio: user.bio,
      });

      return user;
    });

    await this.backendCache.invalidateUserProfile(created.id);
    await this.backendCache.invalidateUsersDirectory();
    await this.backendCache.invalidateSearchUsers();

    return created;
  }

  async update(id: string, updatedUser: UpdateUserDto) {
    try {
      const updated = await this.database.$transaction(async (tx) => {
        const user = await tx.user.update({
          where: { id },
          data: updatedUser,
        });

        await this.searchSyncService.enqueueUserUpsert(tx, {
          id: user.id,
          name: user.name,
          handle: user.handle,
          bio: user.bio,
        });

        return user;
      });

      await this.invalidateUserReadModels(id);
      return updated;
    } catch {
      throw new NotFoundException('User not found');
    }
  }

  async updateProfileInfo(id: string, profile: UpdateMyProfileDto) {
    const payload: UpdateUserDto = {};
    if (typeof profile.name === 'string') {
      payload.name = profile.name.trim();
    }
    if (typeof profile.email === 'string') {
      payload.email = profile.email.trim();
    }
    if (typeof profile.gender === 'string') {
      payload.gender = profile.gender;
    }
    if (typeof profile.bio === 'string') {
      payload.bio = profile.bio.trim();
    }

    return this.update(id, payload);
  }

  async updateAvatar(id: string, avatar: { buffer: Buffer; mimetype: string }) {
    const avatarUrl = await this.storageService.uploadPublicFile({
      buffer: avatar.buffer,
      mimetype: avatar.mimetype,
    });

    return this.update(id, { avatarUrl });
  }

  async deleteAvatar(id: string) {
    try {
      const updated = await this.database.$transaction(async (tx) => {
        const user = await tx.user.update({
          where: { id },
          data: { avatarUrl: null },
        });

        await this.searchSyncService.enqueueUserUpsert(tx, {
          id: user.id,
          name: user.name,
          handle: user.handle,
          bio: user.bio,
        });

        return user;
      });

      await this.invalidateUserReadModels(id);
      return updated;
    } catch {
      throw new NotFoundException('User not found');
    }
  }

  async delete(id: string) {
    try {
      const deleted = await this.database.$transaction(async (tx) => {
        const user = await tx.user.delete({ where: { id } });
        await this.searchSyncService.enqueueUserDelete(tx, id);
        return user;
      });

      await this.invalidateUserReadModels(id);
      return deleted;
    } catch {
      throw new NotFoundException('User not found');
    }
  }

  private async invalidateUserReadModels(userId: string) {
    await this.backendCache.invalidateUserProfile(userId);
    await this.backendCache.invalidateUsersDirectory();
    await this.backendCache.invalidatePostsProjection();
    await this.backendCache.invalidateSearchUsers();
  }
}

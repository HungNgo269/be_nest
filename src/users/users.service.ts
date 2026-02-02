import { Injectable, NotFoundException } from '@nestjs/common';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { Gender, User } from '@prisma/client';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(UsersService.name);
  }

  async create(userDto: CreateUserDto): Promise<User> {
    const id = this.snowflake.generate().toString();
    this.logger.log(`Creating user ${id}`);

    return this.database.user.create({
      data: {
        id: id,
        ...userDto,
      },
    });
  }

  findAll(gender?: Gender) {
    this.logger.log(`Finding users${gender ? ` with gender ${gender}` : ''}`);
    return this.database.user.findMany({
      where: gender ? { gender } : undefined,
    });
  }

  async findOne(id: string) {
    this.logger.log(`Finding user ${id}`);
    const user = await this.database.user.findUnique({ where: { id } });
    if (!user) {
      this.logger.warn(`User not found: ${id}`);
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async update(id: string, updatedUser: UpdateUserDto) {
    this.logger.log(`Updating user ${id}`);
    try {
      return await this.database.user.update({
        where: { id },
        data: updatedUser,
      });
    } catch {
      this.logger.warn(`User not found: ${id}`);
      throw new NotFoundException('User not found');
    }
  }

  async delete(id: string) {
    this.logger.log(`Deleting user ${id}`);
    try {
      return await this.database.user.delete({ where: { id } });
    } catch {
      this.logger.warn(`User not found: ${id}`);
      throw new NotFoundException('User not found');
    }
  }
}

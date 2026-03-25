import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class RequestRegisterCodeDto {
  @IsEmail()
  @ApiProperty({ example: 'user@example.com', description: 'User email' })
  email: string;
}

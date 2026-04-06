import { Controller, UsePipes, ValidationPipe } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { UserService } from './user.service';
import { CreateUserDto } from './dto/create-user.dto';

@Controller()
export class UserController {
  constructor(private readonly userService: UserService) {}

  @GrpcMethod('UserService', 'CreateUser')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async createUser(data: CreateUserDto) {
    return this.userService.createUser(data);
  }

  @GrpcMethod('UserService', 'GetUserById')
  async getUserById(data: { id: string }) {
    return this.userService.getUserById(data.id);
  }
}

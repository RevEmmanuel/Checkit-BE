import { Injectable, Logger } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { status as GrpcStatus } from '@grpc/grpc-js';
import { PrismaService } from '@wallet-system/prisma';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createUser(data: CreateUserDto) {
    this.logger.log(`Creating user with email: ${data.email}`);

    const existingUser = await this.prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      this.logger.warn(`User with email ${data.email} already exists`);
      throw new RpcException({
        code: GrpcStatus.ALREADY_EXISTS,
        message: `User with email ${data.email} already exists`,
      });
    }

    const user = await this.prisma.user.create({
      data: {
        email: data.email,
        name: data.name,
      },
    });

    this.logger.log(`User created successfully with id: ${user.id}`);
    return this.formatUser(user);
  }

  async getUserById(id: string) {
    this.logger.log(`Fetching user with id: ${id}`);

    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      this.logger.warn(`User with id ${id} not found`);
      throw new RpcException({
        code: GrpcStatus.NOT_FOUND,
        message: `User with id ${id} not found`,
      });
    }

    return this.formatUser(user);
  }

  private formatUser(user: { id: string; email: string; name: string; createdAt: Date }) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt.toISOString(),
    };
  }
}

import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ClientGrpc, RpcException } from '@nestjs/microservices';
import { status as GrpcStatus } from '@grpc/grpc-js';
import { PrismaService } from '@wallet-system/prisma';
import { Observable, firstValueFrom } from 'rxjs';

interface UserServiceGrpc {
  getUserById(data: { id: string }): Observable<{
    id: string;
    email: string;
    name: string;
    createdAt: string;
  }>;
}

@Injectable()
export class WalletService implements OnModuleInit {
  private readonly logger = new Logger(WalletService.name);
  private userService: UserServiceGrpc;

  constructor(
    @Inject('USER_PACKAGE') private readonly userClient: ClientGrpc,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    this.userService =
      this.userClient.getService<UserServiceGrpc>('UserService');
  }

  async createWallet(userId: string) {
    this.logger.log(`Creating wallet for user: ${userId}`);

    await this.verifyUserExists(userId);

    const existingWallet = await this.prisma.wallet.findUnique({
      where: { userId },
    });

    if (existingWallet) {
      this.logger.warn(`Wallet already exists for user: ${userId}`);
      throw new RpcException({
        code: GrpcStatus.ALREADY_EXISTS,
        message: `Wallet already exists for user ${userId}`,
      });
    }

    const wallet = await this.prisma.wallet.create({
      data: { userId, balance: 0 },
    });

    this.logger.log(`Wallet created successfully: ${wallet.id}`);
    return this.formatWallet(wallet);
  }

  async getWallet(userId: string) {
    this.logger.log(`Fetching wallet for user: ${userId}`);

    const wallet = await this.prisma.wallet.findUnique({
      where: { userId },
    });

    if (!wallet) {
      this.logger.warn(`Wallet not found for user: ${userId}`);
      throw new RpcException({
        code: GrpcStatus.NOT_FOUND,
        message: `Wallet not found for user ${userId}`,
      });
    }

    return this.formatWallet(wallet);
  }

  async creditWallet(userId: string, amount: number) {
    this.logger.log(`Crediting wallet for user ${userId} with amount: ${amount}`);

    if (amount <= 0) {
      throw new RpcException({
        code: GrpcStatus.INVALID_ARGUMENT,
        message: 'Credit amount must be greater than 0',
      });
    }

    const wallet = await this.prisma.wallet.findUnique({
      where: { userId },
    });

    if (!wallet) {
      throw new RpcException({
        code: GrpcStatus.NOT_FOUND,
        message: `Wallet not found for user ${userId}`,
      });
    }

    const updatedWallet = await this.prisma.wallet.update({
      where: { userId },
      data: { balance: { increment: amount } },
    });

    this.logger.log(
      `Wallet credited successfully. New balance: ${updatedWallet.balance}`,
    );
    return this.formatWallet(updatedWallet);
  }

  async debitWallet(userId: string, amount: number) {
    this.logger.log(`Debiting wallet for user ${userId} with amount: ${amount}`);

    if (amount <= 0) {
      throw new RpcException({
        code: GrpcStatus.INVALID_ARGUMENT,
        message: 'Debit amount must be greater than 0',
      });
    }

    const updatedWallet = await this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({
        where: { userId },
      });

      if (!wallet) {
        throw new RpcException({
          code: GrpcStatus.NOT_FOUND,
          message: `Wallet not found for user ${userId}`,
        });
      }

      if (wallet.balance < amount) {
        this.logger.warn(
          `Insufficient balance. Current: ${wallet.balance}, Requested: ${amount}`,
        );
        throw new RpcException({
          code: GrpcStatus.FAILED_PRECONDITION,
          message: `Insufficient balance. Current balance: ${wallet.balance}, requested debit: ${amount}`,
        });
      }

      return tx.wallet.update({
        where: { userId },
        data: { balance: { decrement: amount } },
      });
    });

    this.logger.log(
      `Wallet debited successfully. New balance: ${updatedWallet.balance}`,
    );
    return this.formatWallet(updatedWallet);
  }

  private async verifyUserExists(userId: string): Promise<void> {
    try {
      await firstValueFrom(this.userService.getUserById({ id: userId }));
    } catch (error) {
      this.logger.error(`User verification failed for id: ${userId}`);
      throw new RpcException({
        code: GrpcStatus.NOT_FOUND,
        message: `User with id ${userId} not found. Cannot create wallet for non-existent user.`,
      });
    }
  }

  private formatWallet(wallet: {
    id: string;
    userId: string;
    balance: number;
    createdAt: Date;
  }) {
    return {
      id: wallet.id,
      userId: wallet.userId,
      balance: parseFloat(wallet.balance.toFixed(2)),
      createdAt: wallet.createdAt.toISOString(),
    };
  }
}

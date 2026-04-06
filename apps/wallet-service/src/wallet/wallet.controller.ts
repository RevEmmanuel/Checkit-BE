import { Controller, UsePipes, ValidationPipe } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { WalletService } from './wallet.service';
import { CreateWalletDto } from './dto/create-wallet.dto';
import { WalletTransactionDto } from './dto/wallet-transaction.dto';

@Controller()
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @GrpcMethod('WalletService', 'CreateWallet')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async createWallet(data: CreateWalletDto) {
    return this.walletService.createWallet(data.userId);
  }

  @GrpcMethod('WalletService', 'GetWallet')
  async getWallet(data: { userId: string }) {
    return this.walletService.getWallet(data.userId);
  }

  @GrpcMethod('WalletService', 'CreditWallet')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async creditWallet(data: WalletTransactionDto) {
    return this.walletService.creditWallet(data.userId, data.amount);
  }

  @GrpcMethod('WalletService', 'DebitWallet')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async debitWallet(data: WalletTransactionDto) {
    return this.walletService.debitWallet(data.userId, data.amount);
  }
}

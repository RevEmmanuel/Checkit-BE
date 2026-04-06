import {
  Body,
  Controller,
  Get,
  Inject,
  OnModuleInit,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ClientGrpc } from '@nestjs/microservices';
import { Observable, firstValueFrom } from 'rxjs';

interface WalletServiceGrpc {
  createWallet(data: { userId: string }): Observable<any>;
  getWallet(data: { userId: string }): Observable<any>;
  creditWallet(data: { userId: string; amount: number }): Observable<any>;
  debitWallet(data: { userId: string; amount: number }): Observable<any>;
}

@Controller('wallets')
export class WalletController implements OnModuleInit {
  private walletService: WalletServiceGrpc;

  constructor(
    @Inject('WALLET_PACKAGE') private readonly walletClient: ClientGrpc,
  ) {}

  onModuleInit() {
    this.walletService =
      this.walletClient.getService<WalletServiceGrpc>('WalletService');
  }

  @Post()
  async createWallet(@Body() body: { userId: string }) {
    return firstValueFrom(this.walletService.createWallet(body));
  }

  @Get(':userId')
  async getWallet(@Param('userId', ParseUUIDPipe) userId: string) {
    return firstValueFrom(this.walletService.getWallet({ userId }));
  }

  @Post(':userId/credit')
  async creditWallet(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: { amount: number },
  ) {
    return firstValueFrom(
      this.walletService.creditWallet({ userId, amount: body.amount }),
    );
  }

  @Post(':userId/debit')
  async debitWallet(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: { amount: number },
  ) {
    return firstValueFrom(
      this.walletService.debitWallet({ userId, amount: body.amount }),
    );
  }
}

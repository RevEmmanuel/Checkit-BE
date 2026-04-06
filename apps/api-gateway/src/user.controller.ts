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

interface UserServiceGrpc {
  createUser(data: { email: string; name: string }): Observable<any>;
  getUserById(data: { id: string }): Observable<any>;
}

interface WalletServiceGrpc {
  createWallet(data: { userId: string }): Observable<any>;
}

@Controller('users')
export class UserController implements OnModuleInit {
  private userService: UserServiceGrpc;
  private walletService: WalletServiceGrpc;

  constructor(
    @Inject('USER_PACKAGE') private readonly userClient: ClientGrpc,
    @Inject('WALLET_PACKAGE') private readonly walletClient: ClientGrpc,
  ) {}

  onModuleInit() {
    this.userService = this.userClient.getService<UserServiceGrpc>('UserService');
    this.walletService = this.walletClient.getService<WalletServiceGrpc>('WalletService');
  }

  @Post()
  async createUser(@Body() body: { email: string; name: string }) {
    const user = await firstValueFrom(this.userService.createUser(body));
    const wallet = await firstValueFrom(this.walletService.createWallet({ userId: user.id }));
    return { ...user, wallet };
  }

  @Get(':id')
  async getUserById(@Param('id', ParseUUIDPipe) id: string) {
    return firstValueFrom(this.userService.getUserById({ id }));
  }
}

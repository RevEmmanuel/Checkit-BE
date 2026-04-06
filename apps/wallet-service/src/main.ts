import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.GRPC,
      options: {
        package: 'wallet',
        protoPath: join(process.cwd(), '../../packages/proto/wallet.proto'),
        url: process.env.WALLET_SERVICE_URL || 'localhost:50052',
      },
    },
  );

  app.useLogger(app.get(Logger));
  await app.listen();

  console.log('Wallet Service is running on gRPC at localhost:50052');
}

bootstrap();

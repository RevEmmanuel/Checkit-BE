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
        package: 'user',
        protoPath: join(process.cwd(), '../../packages/proto/user.proto'),
        url: process.env.USER_SERVICE_URL || 'localhost:50051',
      },
    },
  );

  app.useLogger(app.get(Logger));
  await app.listen();

  console.log('User Service is running on gRPC at localhost:50051');
}

bootstrap();

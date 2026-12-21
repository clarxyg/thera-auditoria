import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule, configurar } from './app.module';

async function main() {
  const app = configurar(await NestFactory.create(AppModule));
  await app.listen(process.env.PORT ?? 3001, '127.0.0.1');
}
void main();

import { INestApplication, Module, ValidationPipe } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AiProvider, criarProvider } from './ai/ai';
import { IndiceAlertas } from './alertas/indice';
import { AlertaStore, PrismaAlertaStore } from './alertas/store';
import { BuscaContrato, criarEmbedder } from './ai/busca';
import { LimiteIa } from './ai/limite';
import { ApiController, AuthController } from './api.controller';
import { AuditStore, PrismaAuditStore } from './audit/store';
import { JwtGuard, RegionalGuard, RolesGuard } from './auth/auth';
import { PrismaService, PrismaSourceRepository, SourceRepository } from './data/repository';

function segredo() {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error('JWT_SECRET não definido');
  return s;
}

@Module({
  imports: [JwtModule.registerAsync({ useFactory: () => ({ secret: segredo(), signOptions: { expiresIn: '8h' } }) })],
  controllers: [AuthController, ApiController],
  providers: [
    PrismaService, JwtGuard, RolesGuard, RegionalGuard,
    { provide: SourceRepository, useClass: PrismaSourceRepository },
    { provide: AuditStore, useClass: PrismaAuditStore },
    { provide: AlertaStore, useClass: PrismaAlertaStore },
    IndiceAlertas,
    { provide: AiProvider, useFactory: () => criarProvider() },
    { provide: BuscaContrato, inject: [AuditStore], useFactory: (store: AuditStore) => new BuscaContrato(store, criarEmbedder()) },
    { provide: LimiteIa, inject: [AuditStore], useFactory: (store: AuditStore) => new LimiteIa(store, Number(process.env.AI_LIMITE_POR_MINUTO) || 10) },
  ],
})
export class AppModule {}

export function configurar(app: INestApplication) {
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  return app;
}

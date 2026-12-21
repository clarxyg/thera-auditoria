import { CanActivate, createParamDecorator, ExecutionContext, ForbiddenException, Injectable, NotFoundException, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { SourceRepository } from '../data/repository';
import { ContractData } from '../domain/types';

export type Papel = 'ANALISTA' | 'LEITOR';
export interface Usuario { id: string; nome: string; papel: Papel; regionais: string[] }

/** Usuários de demonstração. Em produção o token viria do IdP corporativo com estas mesmas claims. */
export const USUARIOS: Usuario[] = [
  { id: 'ana', nome: 'Ana (Analista Sul)', papel: 'ANALISTA', regionais: ['SUL'] },
  { id: 'bruno', nome: 'Bruno (Analista Sudeste)', papel: 'ANALISTA', regionais: ['SUDESTE'] },
  { id: 'carla', nome: 'Carla (Leitora corporativa)', papel: 'LEITOR', regionais: ['SUL', 'SUDESTE'] },
];

export interface Req { headers: Record<string, string>; params: Record<string, string>; user: Usuario; contrato?: ContractData }

@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Req>();
    const [tipo, token] = (req.headers.authorization ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) throw new UnauthorizedException();
    try {
      const { sub } = await this.jwt.verifyAsync<{ sub: string }>(token);
      const user = USUARIOS.find((u) => u.id === sub);
      if (!user) throw new Error();
      req.user = user;
      return true;
    } catch { throw new UnauthorizedException(); }
  }
}

export const Papeis = (...p: Papel[]) => SetMetadata('papeis', p);
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    const papeis = this.reflector.get<Papel[]>('papeis', ctx.getHandler());
    if (papeis && !papeis.includes(ctx.switchToHttp().getRequest<Req>().user.papel)) throw new ForbiddenException('Seu perfil é somente leitura.');
    return true;
  }
}

/** Isolamento por Regional. Contrato de outra Regional responde 404, para não confirmar que existe. */
@Injectable()
export class RegionalGuard implements CanActivate {
  constructor(private readonly repo: SourceRepository) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Req>();
    const id = req.params.contractId ?? req.params.excecaoId?.split(':')[0];
    const contrato = id ? await this.repo.findById(id) : null;
    if (!contrato || !req.user.regionais.includes(contrato.contrato.cd_regional)) throw new NotFoundException();
    req.contrato = contrato;
    return true;
  }
}

export const User = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<Req>().user);
export const Contrato = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<Req>().contrato);

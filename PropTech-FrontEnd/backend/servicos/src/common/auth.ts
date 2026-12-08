import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { verify } from 'jsonwebtoken';

export type Ator = {
  perfil: 'SINDICO' | 'MORADOR';
  moradorId: number | null;
  usuarioId: number;
};

type Pedido = {
  headers: { authorization?: string };
  user?: Ator;
};

const ROTA_PUBLICA = Symbol('rotaPublica');
const APENAS_SINDICO = Symbol('apenasSindico');

export const Publico = () => SetMetadata(ROTA_PUBLICA, true);
export const Sindico = () => SetMetadata(APENAS_SINDICO, true);
export const Usuario = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<Pedido>().user;
});

function idValido(id: unknown): id is number {
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0;
}

function autenticar(cabecalho: string | undefined, segredo: string): Ator {
  const bearer = /^Bearer\s+(\S+)$/i.exec(cabecalho ?? '');
  if (!bearer) throw new UnauthorizedException('Informe o token de acesso.');

  try {
    const dados = verify(bearer[1], segredo, { algorithms: ['HS256'] });
    if (
      typeof dados === 'string' ||
      !Number.isFinite(dados.exp) ||
      !idValido(dados.usuarioId) ||
      (dados.usuarioPerfil !== 'SINDICO' && dados.usuarioPerfil !== 'MORADOR') ||
      (dados.moradorId !== null && !idValido(dados.moradorId))
    ) {
      throw new Error('Claims inválidas');
    }
    return {
      usuarioId: dados.usuarioId,
      perfil: dados.usuarioPerfil,
      moradorId: dados.moradorId,
    };
  } catch {
    throw new UnauthorizedException('Token inválido ou expirado.');
  }
}

export class AutorizacaoGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly segredo: string) {}

  canActivate(ctx: ExecutionContext): boolean {
    const alvos = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(ROTA_PUBLICA, alvos)) return true;

    const req = ctx.switchToHttp().getRequest<Pedido>();
    const ator = autenticar(req.headers.authorization, this.segredo);
    if (ator.perfil === 'MORADOR' && ator.moradorId === null) {
      throw new ForbiddenException('Esta conta não possui morador vinculado.');
    }
    if (this.reflector.getAllAndOverride<boolean>(APENAS_SINDICO, alvos) && ator.perfil !== 'SINDICO') {
      throw new ForbiddenException('Esta operação exige o perfil de síndico.');
    }
    req.user = ator;
    return true;
  }
}

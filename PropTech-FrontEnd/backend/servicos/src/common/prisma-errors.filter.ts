import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { Prisma } from '@prisma/client';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaErrorsFilter implements ExceptionFilter {
  catch(error: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const erros: Record<string, [number, string]> = {
      P2025: [404, 'Registro não encontrado.'],
      P2003: [409, 'O vínculo informado é inválido.'],
      P2002: [409, 'Já existe um registro com esse valor.'],
      P2034: [409, 'O registro foi alterado ao mesmo tempo. Tente novamente.'],
    };
    const [status, mensagem] = erros[error.code] ?? [500, 'Falha ao acessar o banco de Serviços.'];
    host.switchToHttp().getResponse().status(status).json({ statusCode: status, message: mensagem });
  }
}

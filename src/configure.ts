import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AutorizacaoGuard } from './common/auth';

export function configurar(app: INestApplication): void {
  const segredo = process.env.JWT_SECRET?.trim();
  if (!segredo) throw new Error('Defina JWT_SECRET para validar os tokens do MS Moradores.');

  // Prefixo da base de rota configurável por variável de ambiente.
  // Valor padrão vazio: sem prefixo fixo, compatível com o Gateway.
  // Pode ser definido futuramente via API_PREFIX (ex.: condominio/servicos).
  const prefixo = (process.env.API_PREFIX ?? '').replace(/\/+$/, '');
  if (prefixo) app.setGlobalPrefix(prefixo);

  app.useGlobalGuards(new AutorizacaoGuard(app.get(Reflector), segredo));
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }));

  // Swagger só é exposto quando explicitamente habilitado (SWAGGER_ENABLED=1),
  // evitando que a documentação fique disponível indevidamente em produção.
  if (process.env.SWAGGER_ENABLED?.trim() === '1') {
    const swagger = new DocumentBuilder()
      .setTitle('PropTech — API de Serviços')
      .setDescription('Áreas comuns, reservas, ocorrências, manutenções e avisos do condomínio.')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const documento = SwaggerModule.createDocument(app, swagger);
    const caminho = prefixo ? `${prefixo}/docs` : '/docs';
    SwaggerModule.setup(caminho, app, documento);
  }
}

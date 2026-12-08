import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AutorizacaoGuard } from './common/auth';

export function configurar(app: INestApplication): void {
  const segredo = process.env.JWT_SECRET?.trim();
  if (!segredo) throw new Error('Defina JWT_SECRET para validar os tokens do MS Moradores.');

  const prefixo = 'condominio/servicos';
  app.setGlobalPrefix(prefixo);
  app.useGlobalGuards(new AutorizacaoGuard(app.get(Reflector), segredo));
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }));

  const swagger = new DocumentBuilder()
    .setTitle('PropTech — API de Serviços')
    .setDescription('Áreas comuns, reservas, ocorrências, manutenções e avisos do condomínio.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const documento = SwaggerModule.createDocument(app, swagger);
  SwaggerModule.setup(`${prefixo}/docs`, app, documento);
}

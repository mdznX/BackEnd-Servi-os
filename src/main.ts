import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configurar } from './configure';

async function iniciar(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configurar(app);
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT ?? 7524), '0.0.0.0');
}

void iniciar().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : 'Falha ao iniciar a API de Serviços.');
  process.exitCode = 1;
});

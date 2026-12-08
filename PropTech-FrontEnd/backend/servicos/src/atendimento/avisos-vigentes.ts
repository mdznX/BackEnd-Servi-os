import { Prisma } from '@prisma/client';

// Uma data sem horário é válida até o fim do dia no fuso do condomínio.
const calendario = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });

export function avisosVigentes(): Prisma.AvisoWhereInput {
  const agora = new Date();
  const hoje = calendario.format(agora);
  return {
    avisos_status: 1,
    avisos_data_publicacao: { lte: agora },
    OR: [{ avisos_data_expiracao: null }, { avisos_data_expiracao: { gte: hoje } }],
  };
}

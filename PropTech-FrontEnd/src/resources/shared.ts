import type { FieldDef, Option, Rec } from '@/models/types';

export const idFmt = (n: number) => `#${String(n).padStart(4, '0')}`;
export const ativoTxt = (v: number, f = 'ATIVO', i = 'INATIVO') => (v === 1 ? f : i);
export const vazio = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v));
export const radio = (xs: string[]): Option[] => xs.map((x) => ({ value: x, label: x }));
export const horario = (r: Rec) => `${r.reserva_horario_inicio} – ${r.reserva_horario_fim}`;

export const status = (name: string, titulo: string, hint: string): FieldDef => ({ name, label: 'Status', col: name, type: 'toggle', toggleTitle: titulo, toggleHint: hint });

import { ajustesDeAtendimento } from "./atendimento-revisado-schema";
import { z } from "zod";
const nome = z.string().trim().min(1).max(200);
const alteracao = z.strictObject({
  acao: z.literal("editar_negocio"),
  negocio: nome,
  pessoa: nome.nullable(),
  novo_titulo: nome.min(2).nullable(),
  valor_centavos: z.number().int().min(0).max(2147483647).nullable(),
  moeda: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .nullable(),
  fechamento: z.iso.date().nullable(),
});
const estado = z.strictObject({ acao: z.literal("estado_entrada"), nome, ativa: z.boolean() });
export const pedidosDeOperacao = z.strictObject({
  acoes: z
    .array(
      z.discriminatedUnion("acao", [
        ...ajustesDeAtendimento,
        alteracao,
        estado.extend({ entrada: z.uuid() }),
      ]),
    )
    .min(1)
    .max(8),
});
const valores = z.strictObject({
  titulo: z.string(),
  valor: z.number().nullable(),
  fechamento: z.string().nullable(),
});
export const passoOperacaoRevisada = z.strictObject({
  tipo: z.literal("operacao_revisada"),
  operacao: z.uuid(),
  id: z.uuid(),
  versao: z.string(),
  efeito: z.discriminatedUnion("acao", [
    estado.extend({ tipo: z.string(), autoriza_ia: z.boolean(), funil: z.uuid(), etapa: z.uuid() }),
    z.strictObject({
      acao: z.literal("editar_negocio"),
      pessoa: z.string(),
      contato: z.uuid(),
      vendedor: z.uuid().nullable(),
      funil: z.uuid(),
      etapa: z.uuid(),
      moeda: z.string().nullable(),
      antes: valores,
      depois: valores,
    }),
  ]),
});
export type OperacaoRevisada = z.infer<typeof passoOperacaoRevisada>;
export type PedidoDeOperacao = z.infer<typeof pedidosDeOperacao>["acoes"][number];

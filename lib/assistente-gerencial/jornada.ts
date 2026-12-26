import { z } from "zod";

// Uma parte corresponde a uma revisão nativa inteira. A descrição é uma
// intenção, nunca uma instrução executável ou um comprovante.
const resumo = z
  .string()
  .trim()
  .min(3)
  .max(220)
  .regex(/^[^\r\n]+$/);
const parte = z.strictObject({
  resultado: resumo,
  via: z.enum(["implantacao", "operacao", "rotina", "catalogo", "correcao"]),
});
export const ajusteDeJornada = z.strictObject({ motivo: resumo, requisito: parte });
export type AjusteDeJornada = z.infer<typeof ajusteDeJornada>;
export const propostaDeJornada = z.strictObject({
  objetivo: resumo,
  partes: z.array(parte).min(2).max(6),
});
export const jornadaSchema = propostaDeJornada
  .extend({
    indice: z.number().int().min(0).max(5),
    anterior: z.uuid().nullable(),
    ajuste: resumo.optional(),
  })
  .refine((j) => j.indice < j.partes.length && (j.indice === 0) === (j.anterior === null));
export type Jornada = z.infer<typeof jornadaSchema>;
export type Via = Jornada["partes"][number]["via"];
export type PropostaDeJornada = z.infer<typeof propostaDeJornada>;

export function temProxima(j: Jornada | undefined) {
  return !!j && j.indice + 1 < j.partes.length;
}

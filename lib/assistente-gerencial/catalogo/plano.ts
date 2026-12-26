import { z } from "zod";
import { passoConfiguracaoIA } from "./configuracao-de-ia-schema";
import { passoOperacao } from "./operacao-ia-schema";
import { passoInbox } from "./apoio-inbox-schema";
import { passoRegistro } from "./registro-comercial-schema";
import { passoAmigo, passoClinico } from "./clinica-schema";
import { passoDeSetor } from "./gestao-da-empresa-schema";
import { passoDocumento, passoDiagnostico } from "./oportunidade-schema";
import { passoEditarTarefa } from "./tarefas-da-equipe-schema";
import { passoResponsavelDoNegocio } from "./responsavel-do-negocio-schema";
import { passoAgenda, passoResponsavel } from "./agenda-do-operador-schema";
import { passoDesfecho } from "./desfecho-schema";
import { passoCadastro, passoAcaoCampanha, passoDeProspeccao } from "./cadastro-comercial-schema";

const nome = z.string().trim().min(2).max(200);
const id = z.uuid();
const instante = z.iso.datetime({ offset: true });
export const pessoaDoPedido = z.strictObject({
  nome,
  email: z.email().max(254).nullable(),
  telefone: z
    .string()
    .regex(/^\+[1-9]\d{7,14}$/)
    .nullable(),
  se_ausente: z.enum(["perguntar", "cadastrar"]),
});
export const grupoDePessoas = z.strictObject({
  por: z.literal("pessoas"),
  pessoas: z.array(pessoaDoPedido).min(1).max(24),
});
export type PessoaDoPedido = z.infer<typeof pessoaDoPedido>;
export const grupoPorNomes = z.strictObject({
  por: z.literal("nomes"),
  nomes: z.array(nome).min(1).max(4),
});
export const grupoPorEtiqueta = z.strictObject({
  por: z.literal("etiqueta"),
  etiqueta: nome,
  dia_do_cadastro: z.iso.date().nullable(),
});
export const grupoPorCadastro = z.strictObject({
  por: z.literal("cadastro"),
  nome,
  email: z.email().max(254),
});
const grupo = z.discriminatedUnion("por", [grupoPorNomes, grupoPorEtiqueta, grupoPorCadastro]);
export const corrigirTratamento = z.strictObject({
  tipo: z.literal("tratamento"),
  depois: z.string().trim().min(1).max(200),
});
export const passosComerciais = [
  z.strictObject({
    tipo: z.literal("negocio"),
    funil: nome,
    etapa: nome.nullable(),
    titulo: nome,
    mover_se_aberto: z.boolean().nullable().optional(),
  }),
  z.strictObject({ tipo: z.literal("mover_negocio"), funil: nome, etapa: nome }),
  z.strictObject({
    tipo: z.literal("tarefa"),
    titulo: nome,
    dia: z.iso.date(),
    hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  }),
] as const;
const pessoa = z.strictObject({ id, nome: z.string(), versao: instante });
const referenciaComercial = pessoa.extend({ versao: instante.nullable() });
const alvoDaInbox = {
  id,
  pessoa: z.string(),
  ficha: id,
  setor: id.nullable(),
  dono: id.nullable(),
  versao: instante,
};
export const passo = z.discriminatedUnion("tipo", [
  z.strictObject({
    tipo: z.literal("ficha"),
    id,
    nome,
    email: pessoaDoPedido.shape.email,
    telefone: pessoaDoPedido.shape.telefone,
    versao: instante.nullable(),
  }),
  passoConfiguracaoIA,
  passoCadastro,
  passoAcaoCampanha,
  passoDeSetor,
  passoOperacao,
  passoInbox,
  passoRegistro,
  passoAmigo,
  passoClinico,
  passoResponsavel,
  passoAgenda,
  passoDesfecho,
  passoResponsavelDoNegocio,
  passoDocumento,
  passoDiagnostico,
  passoEditarTarefa,
  passoDeProspeccao,
  z.strictObject({
    tipo: z.literal("repasse"),
    ...alvoDaInbox,
    operacao: id,
    destino: id,
    atendente: z.string(),
    donoAnterior: z.string().nullable(),
    numero: id.nullable(),
    nomeNumero: z.string().nullable(),
    negocio: z.enum(["acompanha", "fica"]).nullable(),
  }),
  z.strictObject({
    tipo: z.literal("nota_interna"),
    ...alvoDaInbox,
    operacao: id,
    texto: z.string().min(1).max(4096),
    aposRepasse: id.nullable(),
  }),
  z.strictObject({
    tipo: z.literal("setor_da_conversa"),
    ...alvoDaInbox,
    operacao: id,
    destino: id,
    nomeSetor: z.string(),
    setorAnterior: z.string().nullable(),
    aposRepasse: id.nullable(),
  }),
  z.strictObject({
    tipo: z.literal("negocio"),
    contato: referenciaComercial,
    funil: pessoa,
    etapa: pessoa,
    titulo: z.string(),
    existente: pessoa.nullable(),
    responsavel: z.strictObject({ id, nome: z.string().nullable() }).nullable().optional(),
    origem: pessoa.optional(),
  }),
  z.strictObject({
    tipo: z.literal("tratamento"),
    contato: pessoa,
    antes: z.string().nullable(),
    depois: corrigirTratamento.shape.depois,
  }),
  z.strictObject({
    tipo: z.literal("tarefa"),
    contato: referenciaComercial,
    titulo: nome,
    prazo: instante,
    negocio: z.number().int().nonnegative().nullable(),
  }),
]);
export const recibo = z.strictObject({
  arquivo: z.string().max(180).optional(),
  avisos: z.array(z.string()).optional(),
  id,
  versao: instante,
});
export const dadosDoPlano = z.strictObject({
  id,
  objetivo: z.string().trim().min(5).max(240).optional(),
  org: id,
  usuario: id,
  vence: instante,
  fuso: z.string().max(80),
  via_catalogo: z.literal(true).optional(),
  publico: z
    .union([grupo, grupoPorEtiqueta.extend({ selecionados: z.array(id).min(1).max(4) })])
    .nullable(),
  passos: z.array(passo).min(1).max(12),
  conferidos: z.array(recibo).max(12),
});
export type Passo = z.infer<typeof passo>;
export type ReciboDoPasso = z.infer<typeof recibo>;
export type DadosDoPlano = z.infer<typeof dadosDoPlano>;

export type PedidoDePlano = { passos: z.infer<(typeof passosComerciais)[number]>[] };
export type Plano = { dados: DadosDoPlano };
export const montarRevisao = (dados: DadosDoPlano): Plano => ({ dados: dadosDoPlano.parse(dados) });

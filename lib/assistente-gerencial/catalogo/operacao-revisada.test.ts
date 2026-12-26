import { randomUUID } from "node:crypto";
import { vi, expect, it, beforeEach } from "vitest";
import {
  proporOperacoes,
  revisarOperacao,
  gravarOperacao,
  conferirOperacao,
} from "./operacao-revisada";
import { pedidosDeOperacao, passoOperacaoRevisada } from "./operacao-revisada-schema";
import { incluirAjustesRevisados } from "./objetivo-do-operador";
import type { ContextoPlano } from "./preparar-plano";
const ctx = vi.hoisted(() => ({
  catalogo: vi.fn(),
  lead: vi.fn(),
  conferir: vi.fn(),
  gravar: vi.fn(),
  entrada: vi.fn(),
  suporte: vi.fn(),
  antes: vi.fn(),
  disparo: vi.fn(),
}));
vi.mock("./catalogo-do-operador", () => ({ catalogoDoOperador: ctx.catalogo }));
vi.mock("./rotina-do-negocio", () => ({ localizarNegocio: ctx.lead }));
vi.mock("@/app/api/v1/leads/_handler", () => ({ updateLeadHandler: ctx.gravar }));
vi.mock("@/lib/operacao/entradas-automaticas", () => ({ definirEntradaRevisada: ctx.entrada }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: ctx.suporte }));
vi.mock("../recibo-do-operador", () => ({ reciboDaOperacao: ctx.conferir }));
vi.mock("./preparar-plano", () => ({
  acesso: async () => ({ org: { role: "manager" }, user: { idioma: "pt" } }),
  semDisparo: ctx.disparo,
  Impedimento: class extends Error {},
  mudou: "mudou",
  unico: (xs: unknown[], msg: string) => {
    if (xs.length !== 1) throw new Error(msg);
    return xs[0];
  },
}));
const lead = {
  id: randomUUID(),
  contact_id: randomUUID(),
  stage_id: randomUUID(),
  pipeline_id: randomUUID(),
  owner_user_id: randomUUID(),
  owner_agent_id: null,
  status: "open",
  updated_at: "v1",
  pessoa: "Lia",
  title: "Curso",
  value_cents: 500,
  currency: "BRL",
  expected_close_date: null,
};
const fonte = {
  id: randomUUID(),
  name: "Feira",
  kind: "form",
  updated_at: "v1",
  is_active: true,
  authorize_ai_on_capture: true,
  default_pipeline_id: lead.pipeline_id,
  default_stage_id: lead.stage_id,
};
const editar = {
  acao: "editar_negocio" as const,
  negocio: "Curso",
  pessoa: "Lia",
  novo_titulo: null,
  valor_centavos: 0,
  moeda: "BRL",
  fechamento: "2027-03-05",
};
const pausar = {
  acao: "estado_entrada" as const,
  nome: "Feira",
  entrada: randomUUID(),
  ativa: false,
};
const entradas = new Map([[pausar.entrada, { id: fonte.id, versao: "v1" }]]);
const negocios = new Map([
  [
    JSON.stringify({ negocio: "Curso", pessoa: "Lia", regra: null }),
    JSON.stringify([lead.id, "v1", null]),
  ],
]);
const banco = { fontes: [fonte], derivado: false };
function from() {
  const q = {
    select: () => q,
    eq: () => q,
    limit: () => q,
    throwOnError: async () => ({ data: banco.fontes }),
    single: async () => ({ data: { valor_pelas_vendas: banco.derivado } }),
  };
  return q;
}
const c = { org: randomUUID(), usuario: randomUUID(), db: { from } } as unknown as ContextoPlano;
const preparar = async () => {
  const planos = await proporOperacoes(c, [editar, pausar], entradas, negocios);
  return planos.map((p) => passoOperacaoRevisada.parse(p.dados.passos[0]));
};
beforeEach(() => {
  vi.resetAllMocks();
  ctx.catalogo.mockResolvedValue([{ id: editar.acao }, { id: pausar.acao }]);
  ctx.lead.mockResolvedValue(lead);
  banco.fontes = [fonte];
  banco.derivado = false;
});
it("propõe dois alvos sem escrever nem carregar a referência temporária e recusa alvos repetidos", async () => {
  const planos = await proporOperacoes(c, [editar, pausar], entradas, negocios);
  expect(incluirAjustesRevisados([], planos)).toHaveLength(2);
  expect(() => incluirAjustesRevisados([], [...planos, ...planos])).toThrow();
  expect(JSON.stringify(planos)).not.toContain(pausar.entrada);
  expect(ctx.entrada).not.toHaveBeenCalled();
  expect(ctx.gravar).not.toHaveBeenCalled();
});
it("conserva zero e as colunas não solicitadas, amarra a escrita ao dono e exige recibo", async () => {
  const [p] = await preparar();
  if (!p) throw Error();
  await gravarOperacao(c, p, ctx.antes);
  expect(ctx.gravar).toHaveBeenCalledWith(
    c.db,
    expect.objectContaining({ organization_id: c.org }),
    lead.id,
    { value_cents: 0, expected_close_date: editar.fechamento },
    {
      revisaoSemDono: {
        versao: "v1",
        contato: lead.contact_id,
        etapa: lead.stage_id,
        funil: lead.pipeline_id,
        vendedorAnterior: lead.owner_user_id,
      },
    },
  );
  await expect(conferirOperacao(c, p)).rejects.toThrow("mudou");
  ctx.lead.mockResolvedValue({
    ...lead,
    value_cents: 0,
    expected_close_date: editar.fechamento,
    updated_at: "v2",
  });
  await conferirOperacao(c, p);
  expect(ctx.conferir).toHaveBeenCalledWith(c, p.operacao, "crm_lead", "lead.updated", lead.id);
});
it("recusa moeda diferente, valor calculado por vendas, versão alterada e suporte somente leitura", async () => {
  await expect(
    proporOperacoes(c, [{ ...editar, moeda: "EUR" }], entradas, negocios),
  ).rejects.toThrow(/moeda/);
  const [p] = await preparar();
  if (!p) throw Error();
  banco.derivado = true;
  await expect(revisarOperacao(c, p)).rejects.toThrow(/vendas/);
  banco.derivado = false;
  ctx.lead.mockResolvedValue({ ...lead, updated_at: "v2" });
  await expect(gravarOperacao(c, p, ctx.antes)).rejects.toThrow("mudou");
  ctx.suporte.mockResolvedValue({});
  await expect(gravarOperacao(c, p, ctx.antes)).rejects.toThrow(/permissão/);
  expect(ctx.antes).not.toHaveBeenCalled();
  expect(ctx.gravar).not.toHaveBeenCalled();
});
it("exige consulta recente, autorização e nome único antes de pausar", async () => {
  await expect(proporOperacoes(c, [pausar], new Map(), negocios)).rejects.toThrow(/Consulte/);
  banco.fontes = [fonte, fonte];
  await expect(preparar()).rejects.toThrow(/única/);
  ctx.catalogo.mockResolvedValue([]);
  await expect(preparar()).rejects.toThrow(/permissão/);
  expect(ctx.entrada).not.toHaveBeenCalled();
});
it("bloqueia alterações de autorização da IA e confere a pausa com recibo próprio", async () => {
  const [, p] = await preparar();
  if (!p) throw Error();
  banco.fontes = [{ ...fonte, authorize_ai_on_capture: false }];
  await expect(gravarOperacao(c, p, ctx.antes)).rejects.toThrow("mudou");
  expect(ctx.entrada).not.toHaveBeenCalled();
  banco.fontes = [fonte];
  await gravarOperacao(c, p, ctx.antes);
  expect(ctx.entrada).toHaveBeenCalledWith(expect.objectContaining({ organizationId: c.org }), {
    id: fonte.id,
    ativa: false,
    versao: "v1",
  });
  banco.fontes = [{ ...fonte, updated_at: "v2", is_active: false }];
  await conferirOperacao(c, p);
  expect(ctx.conferir).toHaveBeenCalledWith(
    c,
    p.operacao,
    "webhook_source",
    "webhook.source_updated",
    fonte.id,
  );
});
it("recusa campos estranhos, data inexistente e lote acima do limite", () => {
  for (const acoes of [
    [{ ...pausar, path_token: "indevido" }],
    [{ ...editar, fechamento: "2027-02-30" }],
    Array(9).fill(editar),
  ])
    expect(pedidosDeOperacao.safeParse({ acoes }).success).toBe(false);
});

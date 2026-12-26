// @vitest-environment node
import { expect, it, vi } from "vitest";
import { conferirPedido } from "./conferir-pedido";
import { responderComIaDaEmpresa } from "./modelo";
import type { Plano } from "./plano";
vi.mock("./modelo", () => ({ responderComIaDaEmpresa: vi.fn() }));
const pedido = {
  org: "empresa",
  mensagens: [{ role: "user", content: "Para Lia, crie a tarefa Ligar" }],
  planos: [
    {
      assinatura: "nao-compartilhar",
      dados: {
        passos: [
          {
            tipo: "tarefa",
            titulo: "Ligar",
            prazo: "2027-01-20T13:00:00Z",
            contato: { id: "id-do-banco", nome: "Lia" },
            responsavel: { id: "identidade", nome: "Nome confidencial" },
            negocio: null,
          },
        ],
      },
    } as unknown as Plano,
  ],
};
it("usa um segundo leitor sem ferramentas e sem transportar o plano ou os identificadores", async () => {
  vi.mocked(responderComIaDaEmpresa).mockImplementationOnce(async (p) => {
    expect(p.tools).toBeUndefined();
    expect(p.organizationId).toBe("empresa");
    const texto = JSON.stringify(p.messages);
    expect(texto).not.toMatch(/nao-compartilhar|id-do-banco|identidade|Nome confidencial/);
    expect(texto).toContain("Ligar");
    return { result: { text: '{"estado":"coberto","pergunta":null}' } } as never;
  });
  expect((await conferirPedido(pedido)).estado).toBe("coberto");
});
it.each(["sim", "", '{"estado":"coberto","pergunta":null,"executar":true}', '{"estado":"feito"}'])(
  "recusa parecer inválido %s",
  async (text) => {
    vi.mocked(responderComIaDaEmpresa).mockResolvedValueOnce({ result: { text } } as never);
    expect((await conferirPedido(pedido)).estado).toBe("indisponivel");
  },
);

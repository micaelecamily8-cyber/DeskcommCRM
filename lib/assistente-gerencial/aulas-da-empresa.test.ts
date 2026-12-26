// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { aulasDaEmpresa } from "./aulas-da-empresa";
import { consultarManual } from "./manual-do-crm";

it("inclui as aulas do aplicativo instaladas, sem as da plataforma", () => {
  const esperado = readdirSync("curso/licoes")
    .filter((f) => f.endsWith(".json"))
    .map((f) => (JSON.parse(readFileSync("curso/licoes/" + f, "utf8")) as { tela: string }).tela)
    .filter((t) => t.startsWith("/app/"));
  expect(aulasDaEmpresa.map((a) => a.tela).sort()).toEqual(esperado.sort());
});
it("usa também a pergunta original e o texto dos passos na busca entre áreas", async () => {
  const itens = await consultarManual(
    "conectar número WhatsApp",
    "admin",
    aulasDaEmpresa.map((a) => a.tela),
    "/app/webhooks",
    aulasDaEmpresa,
    "Me ensina pelo manual a conectar um número por QR?",
  );
  expect(itens[0]?.href).toBe("/app/connections");
  expect(itens[0]?.passos?.join(" ")).toContain("Números por QR");
});
it("ensina outra área, com passos e apenas nos destinos permitidos", async () => {
  const buscar = (visiveis: string[]) =>
    consultarManual("conectar número QR", "admin", visiveis, "/app/tasks", aulasDaEmpresa);
  expect(await buscar(["/app/connections"])).toMatchObject([
    { href: "/app/connections", passos: expect.any(Array) },
  ]);
  expect(
    await consultarManual(
      "conectar número QR",
      "manager",
      ["/app/connections"],
      "/app/tasks",
      aulasDaEmpresa,
    ),
  ).toEqual([]);
  expect(await buscar([])).toEqual([]);
});

const perguntaDaTela =
  "Como eu faço pra cadastrar uma tarefa nesta tela? Só me ensine pelo manual, sem preparar ou cadastrar nada.";

it.each([
  ["criar uma tarefa no negócio", perguntaDaTela, "Criar uma tarefa"],
  ["cadastrar tarefa na tela de tarefas", perguntaDaTela, "Criar uma tarefa"],
  ["tarefa avulsa sem negócio", "Quero anotar uma tarefa avulsa, sem negócio.", "Criar uma tarefa"],
  ["criar tarefa", "Como criar uma tarefa ligada a um negócio?", "Tarefas ligadas a um negócio"],
  ["planos de tarefa", "Quero criar um plano de tarefa", "Criar um plano"],
  ["tarefa", "Como vejo minhas tarefas no calendário?", "Ver as tarefas no calendário"],
  ["cadastrar contato", "Como cadastro um contato?", "Cadastrando um contato"],
])("distingue a intenção original ao buscar %s para %s", async (assunto, pergunta, licao) => {
  const [item] = await consultarManual(
    assunto,
    "admin",
    aulasDaEmpresa.map((a) => a.tela),
    "/app/tasks",
    aulasDaEmpresa,
    pergunta,
  );
  expect(item?.licao).toBe(licao);
  if (licao === "Criar uma tarefa") {
    expect(item?.passos?.[0]).toContain("Nova tarefa");
    expect(item?.passos?.join(" ")).toContain("Salvar");
  }
});

it("não sugere uma tela oculta mesmo se a pergunta for o título exato da aula", async () => {
  const itens = await consultarManual(
    "tarefa",
    "admin",
    [],
    "/app/tasks",
    aulasDaEmpresa,
    "Criar uma tarefa",
  );
  expect(itens).toEqual([]);
});

it.each([
  [perguntaDaTela, "Criar uma tarefa"],
  [
    "Como criar uma tarefa ligada a um negócio? Só me ensine pelo manual, não cadastre nada.",
    "Tarefas ligadas a um negócio",
  ],
  ["Como cadastro um contato? Só me ensine pelo manual, não crie nada.", "Cadastrando um contato"],
])("confere a pergunta inteira da janela na consulta direta: %s", async (pergunta, aula) => {
  const [primeira] = await consultarManual(
    pergunta,
    "admin",
    aulasDaEmpresa.map((a) => a.tela),
    "/app/tasks",
    aulasDaEmpresa,
    pergunta,
  );
  expect(primeira?.licao).toBe(aula);
});

"use client";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { ResumoDoRegistro } from "./ResumoDoRegistro";
import { telaDoRegistro } from "@/lib/assistente-gerencial/catalogo/registro-comercial-schema";
import { ResumoEdicaoTarefa } from "./ResumoEdicaoTarefa";
import { ResumoConfiguracaoIA } from "./ResumoConfiguracaoIA";
import { telasDaConfiguracao } from "@/lib/assistente-gerencial/catalogo/configuracao-de-ia-schema";
import { ResumoAcaoCampanha, ResumoComercial, destinoComercial } from "./ResumoComercial";
import { useT } from "@/hooks/i18n/useT";
import { ResumoDaOperacao, destinoOperacao } from "./ResumoDaOperacao";
import type { Passo } from "@/lib/assistente-gerencial/catalogo/plano";
export function ResumoDoCatalogo({
  p,
  fuso,
  conferido,
}: {
  p: Passo;
  fuso: string;
  conferido: boolean;
}) {
  const tag = useTagDeIdioma(),
    t = useT();
  if (p.tipo === "sugerir_campo")
    return (
      <div className="space-y-1 wrap-anywhere">
        <strong>
          {p.pessoa} · {p.nome}
        </strong>
        <p>
          {p.rotulo} · {String(p.atual ?? "—")} → {String(p.proposto)}
        </p>
        <blockquote className="border-l-2 pl-2">
          {p.arquivo} · “{p.trecho}”
        </blockquote>
        <p>
          {t("A sugestão vai para revisão no negócio. O cartão só muda após a aprovação do campo.")}
        </p>
      </div>
    );
  if (p.tipo === "diagnostico_comercial") {
    const nomes = {
      segmento: t("Segmento"),
      cnpj: "CNPJ",
      resumo: t("Diagnóstico da empresa"),
      oferta: t("Oferta sugerida"),
    };
    return (
      <div className="space-y-1 wrap-anywhere">
        <strong>
          {t("Diagnóstico da empresa")} · {p.nome}
        </strong>
        {(["segmento", "cnpj", "resumo", "oferta"] as const).map(
          (k) =>
            p.antes[k] !== p.depois[k] && (
              <p key={k}>
                {nomes[k]} · {p.antes[k] ?? "—"} → {p.depois[k]}
              </p>
            ),
        )}
        <p>{t("Ao confirmar, você salva a alteração na ficha em seu nome.")}</p>
      </div>
    );
  }
  if (p.tipo === "operacao_ia") return <ResumoDaOperacao p={p} conferido={conferido} />;
  if (p.tipo === "apoio_inbox") {
    const e = p.efeito;
    return (
      <div className="space-y-1 break-words">
        <strong>
          {e.acao === "rascunho_inbox"
            ? t("Guardar rascunho sem enviar")
            : e.acao === "arquivo_inbox"
              ? t("Guardar arquivo sem enviar")
              : e.acao === "anotar_caso"
                ? t("Registrar nota no caso")
                : t("Resolver caso sem responder")}
        </strong>
        <p>
          {p.pessoa} · {p.canal} · {p.id.slice(0, 8)}
        </p>
        {e.acao === "rascunho_inbox" ? (
          <p className="whitespace-pre-wrap">{e.texto}</p>
        ) : e.acao === "arquivo_inbox" ? (
          <p>
            {t("O arquivo vai para o armazenamento privado da conversa. A IA não lê o conteúdo.")}
          </p>
        ) : (
          <>
            <p>{e.titulo}</p>
            <p className="whitespace-pre-wrap">{e.nota}</p>
            {e.acao === "resolver_caso" && !conferido && (
              <p>{t("A resolução é definitiva. Nenhuma resposta será enviada ao cliente.")}</p>
            )}
          </>
        )}
      </div>
    );
  }
  if (p.tipo === "registro_comercial")
    return <ResumoDoRegistro efeito={p.efeito} conferido={conferido} />;
  if (p.tipo === "editar_tarefa") return <ResumoEdicaoTarefa passo={p} />;
  if (p.tipo === "configuracao_ia") return <ResumoConfiguracaoIA passo={p} />;
  if (p.tipo === "alteracao_amigo") {
    const titulo = {
      cadastrar_paciente: t("Cadastrar paciente e vincular ao contato"),
      vincular_paciente: t("Vincular paciente existente ao contato"),
      alterar_paciente: t("Alterar nome do paciente"),
      confirmar_consulta: t("Confirmar presença na consulta"),
      remarcar_consulta: t("Remarcar consulta"),
      cancelar_consulta: t("Cancelar consulta"),
    }[p.acao];
    return (
      <div className="space-y-1 break-words">
        <strong>{titulo} · Amigo</strong>
        <p>
          {t("Contato")} · {p.responsavel}
        </p>
        <p>
          {t("Paciente")} · {p.paciente}
          {p.novoNome && " → " + p.novoNome}
        </p>
        {p.consulta && (
          <>
            <p>
              {p.consulta.profissional} · {p.consulta.local}
            </p>
            <p>
              {new Date(p.consulta.inicio).toLocaleString(tag, {
                timeZone: p.fuso,
                dateStyle: "short",
                timeStyle: "short",
              })}{" "}
              ({p.fuso})
            </p>
          </>
        )}
        {p.vaga && (
          <p>
            → {p.vaga.selecao.data.split("-").reverse().join("/")} · {p.vaga.hora} ({p.fuso})
          </p>
        )}
        {p.acao === "cadastrar_paciente" && (
          <p>{t("O cadastro usa o telefone da ficha do contato.")}</p>
        )}
        <p>
          {conferido
            ? t("Alteração conferida no Amigo.")
            : t("Confirme apenas se o paciente autorizou esta alteração no Amigo.")}
        </p>
      </div>
    );
  }
  if (p.tipo === "reserva_clinica") {
    const v = p.vaga;
    return (
      <div className="space-y-1 break-words">
        <strong>
          {t("Reserva na clínica")} · {v.selecao.provedor === "amigo" ? "Amigo" : "Feegow"}
        </strong>
        <p>
          {t("Paciente")} · {p.paciente}
        </p>
        <p>
          {t("Contato")} · {p.responsavel}
        </p>
        <p>
          {v.profissional} · {v.procedimento}
          {v.especialidade && " · " + v.especialidade}
        </p>
        <p>
          {t("Unidade")} {v.unidade} · {v.local}
        </p>
        <p>
          {v.selecao.data.split("-").reverse().join("/")} · {v.hora} ({v.fuso})
        </p>
        {v.valor !== null && (
          <p>
            {t("Particular")} ·{" "}
            {(v.valor / 100).toLocaleString(tag, { style: "currency", currency: "BRL" })}
          </p>
        )}
        <p>
          {conferido
            ? t("Reserva conferida pelo comprovante da clínica.")
            : t(
                "Confirme apenas se o paciente autorizou esse horário. A confirmação envia a reserva à clínica.",
              )}
        </p>
      </div>
    );
  }
  if (p.tipo === "editar_setor") {
    const anterior = p.alteracao.campo === "nome" ? p.nome : p.descricao;
    return (
      <div>
        <strong>
          {t("Setor da equipe")} · {p.nome}
        </strong>
        <p>{t(p.alteracao.campo === "nome" ? "Nome" : "Descrição")}</p>
        <p>
          {anterior ?? t("Sem descrição")} → {p.alteracao.valor ?? t("Sem descrição")}
        </p>
      </div>
    );
  }
  if (p.tipo === "responsavel_do_tipo")
    return (
      <div>
        <strong>
          {t("Responsável padrão")} · {p.nome}
        </strong>
        <p>
          {p.anterior ?? t("Sem responsável")} → {p.novo}
        </p>
      </div>
    );
  if (p.tipo === "responsavel_do_negocio")
    return (
      <div>
        <strong>
          {t("Responsável pelo negócio")} · {p.titulo}
        </strong>
        <p>
          {p.pessoa} · {p.id.slice(0, 8)}
        </p>
        <p>
          {t("Sem responsável")} → {p.nome}
        </p>
        {p.diagnostico && (
          <>
            <p>
              {p.diagnostico.nome} · {new Date(p.diagnostico.em).toLocaleString(tag)}
            </p>
            <p>
              {t(
                "A tarefa foi pulada por falta de responsável. Confira a regra na próxima entrada na etapa.",
              )}
            </p>
          </>
        )}
        <p>{t("A atribuição não move o negócio nem repete a automação anterior.")}</p>
      </div>
    );
  if (p.tipo === "desfecho")
    return (
      <div>
        <strong>
          {p.efeito.acao === "encerrar_caso"
            ? t("Encerrar caso sem responder")
            : p.efeito.acao === "encerrar_conversa"
              ? t("Encerrar conversa sem pesquisa")
              : t("Reabrir conversa")}{" "}
          · {p.pessoa}
        </strong>
        <p>
          {p.canal} · {p.id.slice(0, 8)}
        </p>
        {p.efeito.acao === "encerrar_caso" ? (
          <>
            <p>
              {p.efeito.titulo} · {p.efeito.caso.slice(0, 8)}
            </p>
            <p>
              {t("Nota interna")} · {p.efeito.nota}
            </p>
            <p>
              {t("O encerramento do caso é definitivo. A conversa e o negócio ficam como estão.")}
            </p>
          </>
        ) : (
          <p>{t("Apenas a conversa muda. Casos e negócios mantêm a situação atual.")}</p>
        )}
      </div>
    );
  if (p.tipo === "compromisso") {
    const horario = (valor: string) =>
      new Date(valor).toLocaleString(tag, { timeZone: p.fuso, timeZoneName: "short" });
    return (
      <div>
        <strong>
          {
            {
              remarcar: t("Remarcar compromisso"),
              cancelar: t("Cancelar compromisso"),
              confirmar: t("Confirmar compromisso"),
              compareceu: t("Registrar presença"),
              faltou: t("Registrar falta"),
            }[p.alteracao.acao]
          }{" "}
          · {p.titulo}
        </strong>
        <p>
          {t("Responsável")} · {p.responsavel}
        </p>
        <p>
          {horario(p.inicio)} — {horario(p.fim)}
        </p>
        <p>{t("Os avisos e as automações da Agenda continuam valendo.")}</p>
        {p.tipo === "compromisso" &&
          (p.alteracao.acao === "remarcar" ? (
            <p>
              {t("Novo horário")} · {horario(p.alteracao.inicio)} — {horario(p.alteracao.fim)}
            </p>
          ) : (
            p.alteracao.acao === "cancelar" && (
              <p>
                {t("Motivo")} · {p.alteracao.motivo}
              </p>
            )
          ))}
      </div>
    );
  }
  if (p.tipo === "selecao_prospeccao")
    return (
      <div>
        <strong>
          {p.selecionar ? t("Selecionar empresa") : t("Desmarcar empresa")} · {p.empresa}
        </strong>
        <p>{p.lista}</p>
      </div>
    );
  if (p.tipo === "acao_campanha") return <ResumoAcaoCampanha passo={p} />;
  if (p.tipo === "cadastro_comercial") return <ResumoComercial passo={p} />;
  if (p.tipo === "setor_da_conversa")
    return (
      <div>
        <strong>
          {t("Setor de atendimento")} · {p.pessoa}
        </strong>
        <p>
          {p.setorAnterior || t("Sem setor")} → {p.nomeSetor}
        </p>
        <p>
          {p.dono || p.aposRepasse
            ? t("O responsável continua na conversa.")
            : t("A fila poderá distribuir a conversa a um atendente.")}
        </p>
      </div>
    );
  if (p.tipo === "nota_interna")
    return (
      <div>
        <strong>
          {t("Nota interna")} · {p.pessoa}
        </strong>
        <p>{p.texto}</p>
      </div>
    );
  if (p.tipo === "repasse")
    return (
      <div>
        <strong>
          {t("Encaminhar atendimento")} · {p.pessoa}
        </strong>
        <p>
          {p.donoAnterior || (p.dono ? t("Atendente") : t("Sem responsável"))} → {p.atendente}
        </p>
        <p>{t("O atendimento passa para uma pessoa.")}</p>
        {p.numero && (
          <p>
            {t("Número de destino")} · {p.nomeNumero || p.atendente}
          </p>
        )}
        {p.negocio && (
          <p>
            {p.negocio === "acompanha"
              ? t("O negócio acompanha o atendente.")
              : t("O negócio conserva seu responsável.")}
          </p>
        )}
      </div>
    );
  if (p.tipo === "tratamento")
    return (
      <div>
        <strong>
          {t("Nome de preferência")} · {p.contato.nome}
        </strong>
        <p>
          {p.antes === p.depois
            ? t("Já consta na ficha")
            : `${p.antes || t("Sem nome de preferência")} →`}{" "}
          {p.depois}
        </p>
      </div>
    );
  if (p.tipo === "ficha")
    return (
      <>
        <strong>
          {p.versao ? t("Usar contato existente") : t("Cadastrar contato")} · {p.nome}
        </strong>
        {(p.email || p.telefone) && (
          <p className="break-words">{[p.email, p.telefone].filter(Boolean).join(" · ")}</p>
        )}
        <p>
          {p.versao
            ? t("A ficha será mantida como está.")
            : t("Sem abrir conversa nem enviar mensagem.")}
        </p>
      </>
    );
  if (p.tipo === "negocio")
    return (
      <>
        <strong>
          {p.origem
            ? t("Mover negócio")
            : p.existente
              ? t("Usar negócio aberto")
              : t("Criar negócio para mim")}{" "}
          · {p.contato.nome}
        </strong>
        <p>
          {p.titulo} · {p.funil.nome} → {p.origem && <>{p.origem.nome} → </>}
          {p.etapa.nome}
        </p>
        {p.responsavel !== undefined && (
          <p>
            {p.responsavel === null ? (
              t("Negócio sem responsável")
            ) : (
              <>
                {t("Responsável pelo negócio")} · {p.responsavel.nome ?? t("Você")}
              </>
            )}
          </p>
        )}
      </>
    );
  return (
    <>
      <strong>
        {t("Criar ou conferir tarefa para mim")} · {p.contato.nome}
      </strong>
      <p>
        {p.titulo} ·{" "}
        {new Date(p.prazo).toLocaleString(tag, { timeZone: fuso, timeZoneName: "short" })}
        {p.negocio !== null && (
          <>
            {" "}
            · {t("Negócio do passo")} {p.negocio + 1}
          </>
        )}
      </p>
    </>
  );
}

export function destinoDoCatalogo(p: Passo, id: string) {
  return p.tipo === "configuracao_ia"
    ? p.pedido.tipo === "memoria"
      ? telasDaConfiguracao.memoria
      : telasDaConfiguracao[p.pedido.tipo] + "/" + p.id
    : p.tipo === "operacao_ia"
      ? destinoOperacao(p)
      : p.tipo === "apoio_inbox"
        ? "caso" in p.efeito
          ? "/app/ai/cases"
          : "/app/inbox?id=" + p.id + (p.efeito.acao === "rascunho_inbox" ? "&rascunho=" + id : "")
        : p.tipo === "registro_comercial"
          ? telaDoRegistro(p.efeito)
          : p.tipo === "alteracao_amigo"
            ? "/app/integrations/amigo"
            : p.tipo === "reserva_clinica"
              ? "/app/integrations/" + p.vaga.selecao.provedor
              : p.tipo === "editar_setor"
                ? "/app/team?aba=atendimento"
                : p.tipo === "responsavel_do_tipo"
                  ? "/app/settings/tenant/agenda"
                  : p.tipo === "sugerir_campo"
                    ? "/app/leads/" + p.negocio
                    : p.tipo === "diagnostico_comercial"
                      ? "/app/contacts/" + p.id
                      : p.tipo === "editar_tarefa"
                        ? "/app/tasks"
                        : p.tipo === "responsavel_do_negocio"
                          ? "/app/leads/" + p.id
                          : p.tipo === "desfecho"
                            ? p.efeito.acao === "encerrar_caso"
                              ? "/app/ai/cases?caso=" + p.efeito.caso
                              : "/app/inbox?id=" + p.id
                            : p.tipo === "compromisso"
                              ? "/app/agenda"
                              : p.tipo === "selecao_prospeccao"
                                ? "/app/prospecting"
                                : p.tipo === "acao_campanha"
                                  ? "/app/campaigns/" + p.id
                                  : p.tipo === "cadastro_comercial"
                                    ? destinoComercial(p)
                                    : p.tipo === "setor_da_conversa" ||
                                        p.tipo === "repasse" ||
                                        p.tipo === "nota_interna"
                                      ? "/app/inbox?id=" + p.id
                                      : p.tipo === "ficha"
                                        ? "/app/contacts/" + p.id
                                        : p.tipo === "tratamento"
                                          ? "/app/contacts/" + p.contato.id
                                          : p.tipo === "negocio"
                                            ? "/app/leads/" + id
                                            : "/app/tasks";
}

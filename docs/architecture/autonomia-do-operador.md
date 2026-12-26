# Autonomia da IA do operador

A conversa usa as permissões da pessoa e a configuração de IA da empresa. O catálogo em `lib/assistente-gerencial/catalogo/operacoes-revisaveis.ts` separa ações de negócio de ferramentas de preparação. Uma ação cadastrada pode estar indisponível por permissão, módulo, situação do registro ou dependência externa.

## Caminho da decisão

1. A rota `app/api/v1/assistente-gerencial/conversa/route.ts` oferece consultas e ferramentas conforme o modo. Orientação e consulta não confirmam planos.
2. A IA identifica os alvos a partir do pedido e dos dados visíveis. Se faltar um dado ou houver ambiguidade, a pessoa precisa resolvê-la. Um pedido pontual com vários efeitos usa o plano composto. Uma regra para o futuro requer uma automação e uma prova de disparo.
3. A interface mostra os valores em revisão. O servidor confere identidade, empresa, validade, permissões e estado antes do efeito. A autorização se aplica ao passo apresentado.
4. A execução delega aos serviços do produto. A releitura confere o efeito e o comprovante correspondente à operação. Em caso de atraso, `lib/assistente-gerencial/recibo-do-operador.ts` tenta reler apenas o comprovante. Se faltar prova, o operador deve consultar o registro antes de repetir.

## Limites e prova

| Área | Regra de execução | Evidência a conferir |
| --- | --- | --- |
| Contato | O e-mail ou o telefone precisam constar no pedido. Um alvo de cada vez para esses campos. | Valor novo, revisão do registro e ausência de alteração nos demais contatos. |
| Negócio | Resolver o cartão e o responsável. Ao substituir um vendedor, conferir o titular anterior no momento da gravação. | Cartão certo, etapa ou titular solicitado e demais cartões preservados. |
| Funil | Criar ou renomear etapa aberta. Para arquivar, exigir etapa vazia e outra etapa aberta. | Ler o funil de novo, conferir estado e auditoria. |
| Agente | Teste em simulação. Publicação e retorno a uma versão anterior exigem administração e revisão própria. | Versão, conteúdo, vínculo publicado e estado de pausa. |
| Agenda | Uma mudança de horário exige grade válida do responsável e disponibilidade. | Data, hora, fuso, duração e um único compromisso. |

Os serviços de etapas e de versões são compartilhados com as operações nativas. A conversa não recebe credencial MCP nem permissão geral. Para reproduzir uma prova em par, usar os mesmos alvos fictícios, com estado inicial restaurado, comparar resultados e anotar se a execução passou pelo transporte MCP.

## Revisão do sistema

- **Entrada e próximo passo**. Uma pergunta pode terminar em orientação, esclarecimento ou revisão. O plano mostra o que falta confirmar.
- **Responsabilidade e limites**. A empresa, a pessoa e o estado revisado delimitam a mudança. O suporte em leitura não pode escrever. O agente de atendimento mantém seu próprio ciclo de execução.
- **Conflitos e recuperação**. Uma revisão antiga exige nova leitura. Na retomada, conferir o progresso já salvo e o registro da operação antes de criar outra ação.
- **Observação**. Conferir auditoria, recibo e estado final sem copiar credenciais ou dados pessoais para os registros de teste. Exercitar os casos de recusa em `lib/assistente-gerencial/catalogo/mudancas.test.ts` e de atraso em `lib/assistente-gerencial/recibo-do-operador.test.ts`.

## Pedidos com vários públicos

O operador pode descrever tratamentos diferentes para grupos distintos. A ferramenta `preparar_objetivo` recebe a lista em `grupos_comerciais`. A seleção, o fuso, a correspondência dos contatos e a permissão de cada operação são conferidos antes de devolver as revisões. Cada grupo preserva os próprios índices de cartão e os próprios recibos. Se um contato aparecer em dois grupos, a pessoa precisa reunir as instruções. O limite continua em oito revisões de até doze passos cada.

- **Vínculo**. O passo `usar_negocio` procura um único cartão aberto do contato no funil. Se o cartão faltar, a revisão é recusada. Um pedido de criação ou movimentação usa a operação específica.
- **Destino da tarefa**. `responsavel` identifica uma pessoa da equipe pelo nome. `para_vendedor` resolve o dono do cartão para cada contato. Sem os dois, a tarefa fica com o operador. A revisão mostra o destinatário e a referência ao cartão.
- **Confirmação**. A rota de planos confere o estado da empresa, a equipe, o vínculo e os recibos anteriores. A criação usa a rota de tarefas e uma chave que inclui o responsável. O servidor relê a tarefa por empresa, autor, contato, destinatário e cartão e confere prazo e título.
- **Interrupção**. Uma troca de vendedor ou uma revisão adulterada interrompe a execução. Uma confirmação anterior permanece gravada. A pessoa pode consultar o que ocorreu no painel de revisão e pedir um plano atualizado. Grupos independentes podem ser confirmados em outra ordem.
- **Cobertura**. `catalogo/fichas-do-plano.test.ts` cobre o pedido, a revisão e a gravação com dependências simuladas. A separação de grupos verifica o que o modelo submeteu. A interpretação de cada frase da pessoa ainda requer conferência na revisão. Uma tarefa pontual e uma automação para eventos futuros seguem caminhos próprios.

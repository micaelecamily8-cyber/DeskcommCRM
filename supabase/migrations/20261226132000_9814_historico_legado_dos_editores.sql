-- manifest: Converte o histórico compartilhado dos editores após o vencimento, antes de vincular as conversas aos mapas do Studio.

create or replace function public.fn_studio_provisionar()
returns void language plpgsql security definer set search_path = public, pg_temp
as $f$
declare
  historico regclass;
  chave_antiga name;
  ultimo_prazo timestamptz;
begin
  create table if not exists public.canvas_ai_histories (
    organization_id uuid not null references public.organizations(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    surface text not null check (surface in ('followup','automation')),
    resource_id uuid not null,
    messages jsonb not null check (jsonb_typeof(messages) = 'array' and jsonb_array_length(messages) <= 12),
    expires_at timestamptz not null,
    primary key (organization_id, user_id, surface, resource_id)
  );
  -- A versão compartilhada não registrava o autor. Nem o dono do mapa nem
  -- quem instala o módulo pode receber as mensagens em nome de outra pessoa.
  historico := 'public.canvas_ai_histories'::regclass;
  if not exists (select from pg_attribute where attrelid = historico
                 and attname = 'user_id' and not attisdropped) then
    lock table public.canvas_ai_histories in access exclusive mode;
    -- Aceita apenas a estrutura conhecida, inclusive após uma tentativa de
    -- atualização que já tenha criado a coluna calculada do Studio.
    if (select array_agg(attname::text || ':' || atttypid::regtype::text order by attnum)
        from pg_attribute where attrelid = historico and attnum > 0 and not attisdropped
          and not (attname = 'studio_space_id' and attgenerated = 's'))
        is distinct from array['organization_id:uuid','surface:text','resource_id:uuid',
          'messages:jsonb','started_at:timestamp with time zone','expires_at:timestamp with time zone'] then
      raise exception 'Formato do histórico de editores desconhecido. Nenhuma conversa foi convertida.';
    end if;
    select conname into chave_antiga from pg_constraint
      where conrelid = historico and contype = 'p'
        and pg_get_constraintdef(oid) = 'PRIMARY KEY (organization_id, surface, resource_id)';
    if chave_antiga is null then
      raise exception 'Chave do histórico de editores desconhecida. Nenhuma conversa foi convertida.';
    end if;
    select max(expires_at) into ultimo_prazo from public.canvas_ai_histories;
    if ultimo_prazo > now() then
      raise exception 'Há conversas de editores sem identificação de autor ainda vigentes.'
        using hint = format('Pause o uso da IA nos editores e repita a atualização após %s.', ultimo_prazo);
    end if;

    -- Remover vencidas antes da FK evita que um mapa já excluído impeça a atualização.
    delete from public.canvas_ai_histories where expires_at <= now();
    execute format('alter table public.canvas_ai_histories drop constraint %I', chave_antiga);
    alter table public.canvas_ai_histories
      drop column started_at,
      alter column expires_at drop default,
      alter column messages drop default,
      add column user_id uuid not null references auth.users(id) on delete cascade,
      add check (jsonb_typeof(messages) = 'array' and jsonb_array_length(messages) <= 12);
    alter table public.canvas_ai_histories add primary key (organization_id, user_id, surface, resource_id);
    drop policy if exists canvas_ai_histories_select on public.canvas_ai_histories;
    drop policy if exists canvas_ai_histories_delete on public.canvas_ai_histories;
    if to_regprocedure('public.fn_salvar_historico_canvas(uuid,text,uuid,jsonb)') is not null then
      revoke execute on function public.fn_salvar_historico_canvas(uuid,text,uuid,jsonb)
        from public, anon, authenticated, service_role;
    end if;
  end if;
  alter table public.canvas_ai_histories enable row level security;
  revoke all on public.canvas_ai_histories from public, anon, authenticated;
  grant all on public.canvas_ai_histories to service_role;
  create index if not exists canvas_ai_histories_expiry_idx on public.canvas_ai_histories(expires_at);
  -- Mesmo que um grant futuro seja ampliado, o histórico continua privativo da rota.
  drop policy if exists conversa_privada on public.canvas_ai_histories;
  create policy conversa_privada
    on public.canvas_ai_histories as restrictive for all to authenticated
    using (false) with check (false);

  create table if not exists public.studio_spaces (
    id uuid primary key default gen_random_uuid(),
    organization_id uuid not null references public.organizations(id) on delete cascade,
    created_by uuid references auth.users(id) on delete set null,
    name text not null check (char_length(btrim(name)) between 1 and 140),
    graph jsonb not null check (jsonb_typeof(graph) = 'object'),
    viewport jsonb not null check (jsonb_typeof(viewport) = 'object'),
    connection_style text not null check (connection_style in ('angular','suave','fluida')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );
  -- Algumas instalações exigiam o criador mesmo depois da exclusão da conta.
  alter table public.studio_spaces alter column created_by drop not null;
  if not exists (
    select from pg_constraint c join pg_attribute a
      on a.attrelid = c.conrelid and c.conkey = array[a.attnum]
    where c.conrelid = 'public.studio_spaces'::regclass and a.attname = 'created_by'
      and c.contype = 'f' and c.confrelid = 'auth.users'::regclass
  ) then
    alter table public.studio_spaces add foreign key (created_by) references auth.users(id) on delete set null;
  end if;
  create unique index if not exists studio_spaces_org_id_idx on public.studio_spaces(organization_id, id);
  create index if not exists studio_spaces_recent_idx on public.studio_spaces(organization_id, updated_at desc);
  alter table public.studio_spaces enable row level security;
  revoke all on public.studio_spaces from public, anon, authenticated;
  grant all on public.studio_spaces to service_role;
  drop policy if exists espaco_pela_rota on public.studio_spaces;
  -- O atualizador até a v1.63.0 lê cada linha como uma regra obrigatória (ver #1906).
  create policy espaco_pela_rota
    on public.studio_spaces as restrictive for all to authenticated
    using (false) with check (false);

  alter table public.canvas_ai_histories drop constraint if exists canvas_ai_histories_surface_check;
  alter table public.canvas_ai_histories add constraint canvas_ai_histories_surface_check
    check (surface in ('followup','automation','studio'));
  -- A FK vale apenas para o Studio. Bloqueia conversas órfãs mesmo se uma resposta
  -- chegar depois da exclusão do espaço. Não afeta os outros dois editores.
  alter table public.canvas_ai_histories add column if not exists studio_space_id uuid
    generated always as (case when surface = 'studio' then resource_id end) stored;
  alter table public.canvas_ai_histories drop constraint if exists canvas_ai_histories_studio_fk;
  alter table public.canvas_ai_histories add constraint canvas_ai_histories_studio_fk
    foreign key (organization_id,studio_space_id) references public.studio_spaces(organization_id,id) on delete cascade;

  create table if not exists public.assistant_plan_progress (
    organization_id uuid not null references public.organizations(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    plan_id uuid not null,
    plan jsonb not null check (jsonb_typeof(plan) = 'object'),
    state text not null check (state in ('ready','checking','cancelled','done')),
    expires_at timestamptz not null default (now() + interval '7 days'),
    primary key (organization_id, user_id, plan_id)
  );
  alter table public.assistant_plan_progress enable row level security;
  revoke all on public.assistant_plan_progress from public, anon, authenticated;
  grant all on public.assistant_plan_progress to service_role;
  drop policy if exists progresso_privado on public.assistant_plan_progress;
  create policy progresso_privado on public.assistant_plan_progress
    as restrictive for all to authenticated using (false) with check (false);
  create index if not exists assistant_plan_progress_expiry_idx on public.assistant_plan_progress(expires_at);
  perform public.fn_proteger_modulo_provisionado();
end;
$f$;
revoke execute on function public.fn_studio_provisionar() from public, anon, authenticated;
grant execute on function public.fn_studio_provisionar() to service_role;

-- Atualização de instalações que já têm o módulo.
do $atualizar$
begin
  if exists (select 1 from public.modulos_instalados where modulo = 'studio') then
    perform public.fn_studio_provisionar();
  end if;
end;
$atualizar$;

notify pgrst, 'reload schema';

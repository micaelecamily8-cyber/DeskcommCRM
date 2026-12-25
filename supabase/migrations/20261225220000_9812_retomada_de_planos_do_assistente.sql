-- manifest: Guarda por sete dias as revisões iniciadas pelo operador para conferir e retomar seus passos em outra sessão.

create or replace function public.fn_studio_provisionar()
returns void language plpgsql security definer set search_path = public, pg_temp
as $f$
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
  alter table public.canvas_ai_histories enable row level security;
  revoke all on public.canvas_ai_histories from public, anon, authenticated;
  grant all on public.canvas_ai_histories to service_role;
  create index if not exists canvas_ai_histories_expiry_idx on public.canvas_ai_histories(expires_at);
  -- Mesmo que um grant futuro seja ampliado, o histórico continua privativo da rota.
  drop policy if exists conversa_privada on public.canvas_ai_histories;
  create policy conversa_privada
    on public.canvas_ai_histories as restrictive for all to authenticated
    using (false) with check (false);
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

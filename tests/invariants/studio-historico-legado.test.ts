import { expect, it } from "vitest";
import { sql } from "./gov-helpers";

it("preserva conversas sem autor até vencer e só então separa o histórico por pessoa", () => {
  const resultado = sql(`
    begin;
    select public.fn_studio_provisionar();
    -- O teste usa a tabela antiga apenas nesta transação. O rollback repõe a original.
    alter table public.canvas_ai_histories rename to historico_privado_de_controle;
    alter index public.canvas_ai_histories_expiry_idx rename to vencimento_de_controle;
    create table public.canvas_ai_histories (
      organization_id uuid not null references public.organizations(id) on delete cascade,
      surface text not null check (surface in ('studio','automation','followup')),
      resource_id uuid not null,
      messages jsonb not null default '[]',
      started_at timestamptz not null default now(),
      expires_at timestamptz not null default now() + interval '1 day',
      check (expires_at = started_at + interval '1 day'),
      primary key (organization_id, surface, resource_id)
    );
    grant select, delete on public.canvas_ai_histories to authenticated;
    do $teste$
    declare
      empresa uuid := gen_random_uuid();
      mapa uuid := gen_random_uuid();
      autor uuid := gen_random_uuid();
      colega uuid := gen_random_uuid();
      antes jsonb;
      salvas jsonb;
    begin
      insert into public.organizations(id,slug,legal_name,display_name)
        values (empresa,'teste-'||empresa,'Fictícia','Fictícia');
      insert into auth.users(id) values (autor),(colega);
      insert into public.studio_spaces(id,organization_id,created_by,name,graph,viewport,connection_style)
        values (mapa,empresa,autor,'Exemplo','{"x":17}','{}','angular');
      insert into public.canvas_ai_histories(organization_id,surface,resource_id,started_at,expires_at)
        values (empresa,'studio',gen_random_uuid(),now()-interval '2 days',now()-interval '1 day'),
               (empresa,'automation',gen_random_uuid(),now()-interval '1 day',now()),
               (empresa,'followup',gen_random_uuid(),now(),now()+interval '1 day');
      select jsonb_agg(h order by surface) into antes from public.canvas_ai_histories h;
      begin
        perform public.fn_studio_provisionar();
        raise exception 'aceitou histórico vigente sem autor';
      exception when raise_exception then
        if sqlerrm not like 'Há conversas de editores%' then raise; end if;
      end;
      if antes is distinct from (select jsonb_agg(h order by surface) from public.canvas_ai_histories h)
        then raise exception 'mudou dados antes do vencimento'; end if;
      update public.canvas_ai_histories set started_at=now()-interval '1 day', expires_at=now()
        where surface='followup';
      perform public.fn_studio_provisionar();
      if exists (select from public.canvas_ai_histories)
         or has_table_privilege('authenticated','public.canvas_ai_histories','select,delete') then
        raise exception 'sobrou conversa anônima ou acesso direto'; end if;
      perform public.fn_anexar_conversa_editor(empresa,autor,'studio',mapa,'Uma','A');
      perform public.fn_anexar_conversa_editor(empresa,colega,'studio',mapa,'Outra','B');
      select jsonb_agg(h order by user_id) into salvas from public.canvas_ai_histories h;
      perform public.fn_studio_provisionar();
      if jsonb_array_length(salvas) <> 2 or salvas is distinct from
           (select jsonb_agg(h order by user_id) from public.canvas_ai_histories h)
         or not exists (select from public.canvas_ai_histories where user_id=colega and messages->0->>'content'='Outra')
         or not exists (select from public.canvas_ai_histories where user_id=autor and messages->0->>'content'='Uma')
         or not exists (select from public.studio_spaces where id=mapa and graph='{"x":17}'::jsonb) then
        raise exception 'perda de mapa ou de histórico privado'; end if;
      delete from public.studio_spaces where id=mapa;
      if exists (select from public.canvas_ai_histories) then raise exception 'conversa órfã'; end if;
    end;
    $teste$;
    select 'atualizacao_conferida';
    rollback;
  `);
  expect(resultado).toContain("atualizacao_conferida");
});

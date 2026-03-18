-- ==============================================================
-- EVAL SYSTEM - MIGRATION SCRIPT (IDEMPOTENT)
-- Run this in Supabase SQL Editor.
-- Upgrades from a single table (evaluations) to platform mode.
-- ==============================================================

create extension if not exists pgcrypto;

-- 1) Activities catalog table (what tutor publishes)
create table if not exists public.activities (
  id uuid default gen_random_uuid() primary key,
  activity_id text unique not null,
  activity_name text not null,
  description text,
  starts_at timestamp with time zone,
  ends_at timestamp with time zone,
  questions jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  time_limit_minutes integer not null default 45,
  max_attempts integer not null default 1,
  total_questions integer not null default 10,
  total_points integer not null default 20,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.activities add column if not exists description text;
alter table public.activities add column if not exists starts_at timestamp with time zone;
alter table public.activities add column if not exists ends_at timestamp with time zone;
alter table public.activities add column if not exists questions jsonb not null default '[]'::jsonb;
alter table public.activities add column if not exists is_active boolean not null default true;
alter table public.activities add column if not exists time_limit_minutes integer not null default 45;
alter table public.activities add column if not exists max_attempts integer not null default 1;
alter table public.activities add column if not exists total_questions integer not null default 10;
alter table public.activities alter column total_questions set default 10;
alter table public.activities add column if not exists total_points integer not null default 20;
alter table public.activities add column if not exists created_at timestamp with time zone default timezone('utc'::text, now()) not null;
alter table public.activities add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;

-- 2) Ensure evaluations table exists (for brand new projects)
create table if not exists public.evaluations (
  id uuid default gen_random_uuid() primary key,
  student_email text not null,
  student_name text,
  activity_id text not null,
  activity_name text,
  score integer not null,
  total_points integer not null default 20,
  answers jsonb not null default '{}'::jsonb,
  attempt_number integer not null default 1,
  time_spent_seconds integer,
  submitted_at timestamp with time zone default timezone('utc'::text, now()) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3) Upgrade existing evaluations table (keep your current data)
alter table public.evaluations add column if not exists activity_name text;
alter table public.evaluations add column if not exists total_points integer default 20;
alter table public.evaluations add column if not exists answers jsonb default '{}'::jsonb;
alter table public.evaluations add column if not exists attempt_number integer default 1;
alter table public.evaluations add column if not exists time_spent_seconds integer;
alter table public.evaluations add column if not exists submitted_at timestamp with time zone default timezone('utc'::text, now());

update public.evaluations
set total_points = 20
where total_points is null;

update public.evaluations
set submitted_at = created_at
where submitted_at is null;

-- Recompute attempt numbers from historical rows
with ranked as (
  select
    id,
    row_number() over (partition by student_email, activity_id order by created_at, id) as rn
  from public.evaluations
)
update public.evaluations e
set attempt_number = ranked.rn
from ranked
where e.id = ranked.id;

alter table public.evaluations alter column total_points set not null;
alter table public.evaluations alter column attempt_number set not null;
alter table public.evaluations alter column submitted_at set not null;

create unique index if not exists evaluations_student_activity_attempt_idx
  on public.evaluations (student_email, activity_id, attempt_number);

-- 4) Seed activities from old evaluations if needed
insert into public.activities (
  activity_id,
  activity_name,
  description,
  starts_at,
  ends_at,
  questions,
  is_active,
  time_limit_minutes,
  max_attempts,
  total_points
)
select
  e.activity_id,
  coalesce(max(e.activity_name), e.activity_id) as activity_name,
  'Actividad importada desde evaluaciones existentes.' as description,
  null as starts_at,
  null as ends_at,
  '[]'::jsonb as questions,
  true,
  45,
  1,
  coalesce(max(e.total_points), 20)
from public.evaluations e
group by e.activity_id
on conflict (activity_id) do nothing;

-- 5) Default activity for Docker class (upsert)
insert into public.activities (
  activity_id,
  activity_name,
  description,
  starts_at,
  ends_at,
  questions,
  is_active,
  time_limit_minutes,
  max_attempts,
  total_questions,
  total_points
)
values (
  'docker-intro',
  'Introduccion a Docker',
  'Conceptos basicos de contenedores, comandos y ciclo de vida.',
  null,
  null,
  $$[
    {
      "id": "q1",
      "type": "single",
      "text": "¿Cuál es la principal ventaja de Docker frente a una VM tradicional?",
      "points": 2,
      "options": [
        { "id": "a", "text": "Docker arranca más rápido y consume menos recursos", "is_correct": true },
        { "id": "b", "text": "Docker instala un SO completo por contenedor", "is_correct": false },
        { "id": "c", "text": "Docker reemplaza por completo a Kubernetes", "is_correct": false }
      ]
    },
    {
      "id": "q2",
      "type": "single",
      "text": "¿Qué comando lista contenedores en ejecución?",
      "points": 2,
      "options": [
        { "id": "a", "text": "docker images", "is_correct": false },
        { "id": "b", "text": "docker ps", "is_correct": true },
        { "id": "c", "text": "docker build", "is_correct": false }
      ]
    },
    {
      "id": "q3",
      "type": "multiple",
      "text": "Selecciona características de un contenedor Docker:",
      "points": 2,
      "options": [
        { "id": "a", "text": "Ligero", "is_correct": true },
        { "id": "b", "text": "Aislado", "is_correct": true },
        { "id": "c", "text": "Portable", "is_correct": true },
        { "id": "d", "text": "Necesita Guest OS completo", "is_correct": false }
      ]
    },
    {
      "id": "q4",
      "type": "text",
      "text": "Completa: El archivo para definir cómo construir una imagen se llama ____.",
      "points": 2,
      "accepted_answers": ["dockerfile", "docker file", "Dockerfile"]
    },
    {
      "id": "q5",
      "type": "single",
      "text": "¿Cuál es el propósito principal de Docker Hub?",
      "points": 2,
      "options": [
        { "id": "a", "text": "Repositorio de imágenes", "is_correct": true },
        { "id": "b", "text": "Servidor de logs", "is_correct": false },
        { "id": "c", "text": "Firewall de contenedores", "is_correct": false }
      ]
    },
    {
      "id": "q6",
      "type": "multiple",
      "text": "¿Qué comandos pertenecen al ciclo de vida básico?",
      "points": 2,
      "options": [
        { "id": "a", "text": "docker run", "is_correct": true },
        { "id": "b", "text": "docker stop", "is_correct": true },
        { "id": "c", "text": "docker rm", "is_correct": true },
        { "id": "d", "text": "docker ping", "is_correct": false }
      ]
    },
    {
      "id": "q7",
      "type": "text",
      "text": "Completa: Para exponer un puerto se usa la opción ____ en docker run.",
      "points": 2,
      "accepted_answers": ["-p", "p"]
    },
    {
      "id": "q8",
      "type": "single",
      "text": "¿Qué opción mantiene datos fuera del contenedor para persistencia?",
      "points": 2,
      "options": [
        { "id": "a", "text": "Volúmenes", "is_correct": true },
        { "id": "b", "text": "Etiquetas", "is_correct": false },
        { "id": "c", "text": "Layers", "is_correct": false }
      ]
    },
    {
      "id": "q9",
      "type": "text",
      "text": "Escribe una imagen base ligera recomendada en clase.",
      "points": 2,
      "accepted_answers": ["alpine", "alpine linux"]
    },
    {
      "id": "q10",
      "type": "multiple",
      "text": "Buenas prácticas al usar Docker:",
      "points": 2,
      "options": [
        { "id": "a", "text": "Usar --name en contenedores", "is_correct": true },
        { "id": "b", "text": "Un proceso por contenedor", "is_correct": true },
        { "id": "c", "text": "Evitar .dockerignore", "is_correct": false },
        { "id": "d", "text": "Evitar imágenes ligeras", "is_correct": false }
      ]
    }
  ]$$::jsonb,
  true,
  45,
  1,
  10,
  20
)
on conflict (activity_id) do update
set
  activity_name = excluded.activity_name,
  description = excluded.description,
  starts_at = excluded.starts_at,
  ends_at = excluded.ends_at,
  questions = excluded.questions,
  is_active = excluded.is_active,
  time_limit_minutes = excluded.time_limit_minutes,
  max_attempts = excluded.max_attempts,
  total_questions = excluded.total_questions,
  total_points = excluded.total_points,
  updated_at = timezone('utc'::text, now());

-- 6) Foreign key (evaluations -> activities)
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'evaluations_activity_id_fkey'
  ) then
    alter table public.evaluations
      add constraint evaluations_activity_id_fkey
      foreign key (activity_id)
      references public.activities(activity_id)
      on update cascade
      on delete restrict;
  end if;
end $$;

-- 6.1) Helper: sanitize questions for student payloads (no answer key)
create or replace function public.sanitize_questions_for_students(p_questions jsonb)
returns jsonb
language sql
immutable
as $$
  select coalesce(
    jsonb_agg(
      case
        when coalesce(question->>'type', 'single') = 'text' then
          jsonb_build_object(
            'id', coalesce(question->>'id', ''),
            'type', 'text',
            'text', coalesce(question->>'text', ''),
            'points', coalesce((question->>'points')::numeric, 0)
          )
        else
          jsonb_build_object(
            'id', coalesce(question->>'id', ''),
            'type', coalesce(question->>'type', 'single'),
            'text', coalesce(question->>'text', ''),
            'points', coalesce((question->>'points')::numeric, 0),
            'options', coalesce(
              (
                select jsonb_agg(
                  jsonb_build_object(
                    'id', coalesce(option_item->>'id', ''),
                    'text', coalesce(option_item->>'text', '')
                  )
                  order by option_idx
                )
                from jsonb_array_elements(coalesce(question->'options', '[]'::jsonb)) with ordinality as option_row(option_item, option_idx)
              ),
              '[]'::jsonb
            )
          )
      end
      order by question_idx
    ),
    '[]'::jsonb
  )
  from jsonb_array_elements(coalesce(p_questions, '[]'::jsonb)) with ordinality as question_row(question, question_idx);
$$;

-- 6.2) Public activity view for students (without correct answers)
drop view if exists public.activities_public;

create view public.activities_public as
select
  id,
  activity_id,
  activity_name,
  description,
  starts_at,
  ends_at,
  public.sanitize_questions_for_students(questions) as questions,
  is_active,
  time_limit_minutes,
  max_attempts,
  total_questions,
  total_points,
  created_at,
  updated_at
from public.activities;

-- 6.3) Secure server-side grading and submit
create or replace function public.submit_evaluation_secure(
  p_student_email text,
  p_student_name text,
  p_activity_id text,
  p_answers jsonb,
  p_attempt_number integer default null,
  p_time_spent_seconds integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_activity public.activities%rowtype;
  v_question jsonb;
  v_qid text;
  v_type text;
  v_points numeric;
  v_selected jsonb;
  v_student_answer text;
  v_accepted text[];
  v_correct_ids text[];
  v_selected_ids text[];
  v_is_correct boolean;
  v_earned numeric;
  v_answers_detail jsonb := '{}'::jsonb;
  v_max_raw_points numeric := 0;
  v_raw_points numeric := 0;
  v_final_score integer := 0;
  v_total_points integer := 20;
  v_now timestamp with time zone := timezone('utc'::text, now());
  v_existing_attempts integer := 0;
  v_resolved_attempt integer := 1;
begin
  select *
  into v_activity
  from public.activities
  where activity_id = p_activity_id
    and is_active = true
  limit 1;

  if not found then
    raise exception 'ACTIVITY_NOT_AVAILABLE';
  end if;

  if v_activity.starts_at is not null and v_now < v_activity.starts_at then
    raise exception 'ACTIVITY_NOT_STARTED';
  end if;

  if v_activity.ends_at is not null and v_now >= v_activity.ends_at then
    raise exception 'ACTIVITY_CLOSED';
  end if;

  select count(*)
  into v_existing_attempts
  from public.evaluations
  where student_email = p_student_email
    and activity_id = p_activity_id;

  v_resolved_attempt := coalesce(p_attempt_number, v_existing_attempts + 1);
  if v_resolved_attempt <= v_existing_attempts then
    v_resolved_attempt := v_existing_attempts + 1;
  end if;

  if v_existing_attempts >= coalesce(v_activity.max_attempts, 1) or v_resolved_attempt > coalesce(v_activity.max_attempts, 1) then
    raise exception 'ATTEMPTS_EXCEEDED';
  end if;

  for v_question in
    select value
    from jsonb_array_elements(coalesce(v_activity.questions, '[]'::jsonb))
  loop
    v_qid := coalesce(v_question->>'id', '');
    if v_qid = '' then
      continue;
    end if;

    v_type := coalesce(v_question->>'type', 'single');
    v_points := coalesce((v_question->>'points')::numeric, 0);
    v_selected := coalesce(p_answers, '{}'::jsonb) -> v_qid;
    v_is_correct := false;

    v_max_raw_points := v_max_raw_points + v_points;

    if v_type = 'text' then
      v_student_answer := regexp_replace(lower(trim(coalesce(v_selected #>> '{}', ''))), '[[:space:]]+', ' ', 'g');

      select array_agg(regexp_replace(lower(trim(value)), '[[:space:]]+', ' ', 'g'))
      into v_accepted
      from jsonb_array_elements_text(coalesce(v_question->'accepted_answers', '[]'::jsonb)) as txt(value);

      v_is_correct := v_accepted is not null and v_student_answer = any(v_accepted);
    elsif v_type = 'multiple' then
      select coalesce(array_agg(option_item->>'id' order by option_item->>'id'), array[]::text[])
      into v_correct_ids
      from jsonb_array_elements(coalesce(v_question->'options', '[]'::jsonb)) as option_row(option_item)
      where coalesce((option_item->>'is_correct')::boolean, false) = true;

      select coalesce(array_agg(value order by value), array[]::text[])
      into v_selected_ids
      from jsonb_array_elements_text(coalesce(v_selected, '[]'::jsonb)) as selected_row(value);

      v_is_correct := v_selected_ids = v_correct_ids;
    else
      select coalesce(array_agg(option_item->>'id'), array[]::text[])
      into v_correct_ids
      from jsonb_array_elements(coalesce(v_question->'options', '[]'::jsonb)) as option_row(option_item)
      where coalesce((option_item->>'is_correct')::boolean, false) = true;

      v_student_answer := trim(coalesce(v_selected #>> '{}', ''));
      v_is_correct := array_length(v_correct_ids, 1) is not null and v_student_answer = any(v_correct_ids);
    end if;

    v_earned := case when v_is_correct then v_points else 0 end;
    v_raw_points := v_raw_points + v_earned;

    v_answers_detail := v_answers_detail || jsonb_build_object(
      v_qid,
      jsonb_build_object(
        'question_type', v_type,
        'question_text', coalesce(v_question->>'text', ''),
        'selected_answer', coalesce(v_selected, 'null'::jsonb),
        'is_correct', v_is_correct,
        'earned_points', v_earned,
        'max_points', v_points
      )
    );
  end loop;

  v_total_points := coalesce(v_activity.total_points, 20);

  if v_max_raw_points > 0 then
    v_final_score := round((v_raw_points / v_max_raw_points) * v_total_points);
  else
    v_final_score := 0;
  end if;

  insert into public.evaluations (
    student_email,
    student_name,
    activity_id,
    activity_name,
    score,
    total_points,
    answers,
    attempt_number,
    time_spent_seconds,
    submitted_at
  )
  values (
    p_student_email,
    coalesce(nullif(trim(coalesce(p_student_name, '')), ''), 'Alumno sin nombre'),
    v_activity.activity_id,
    v_activity.activity_name,
    v_final_score,
    v_total_points,
    v_answers_detail,
    v_resolved_attempt,
    p_time_spent_seconds,
    v_now
  );

  return jsonb_build_object(
    'score', v_final_score,
    'total_points', v_total_points,
    'attempt_number', v_resolved_attempt,
    'submitted_at', v_now
  );
end;
$$;

-- 7) RLS + policies (compatible with Firebase auth + anon key setup)
alter table public.activities enable row level security;
alter table public.evaluations enable row level security;

drop policy if exists "Allow read for all" on public.evaluations;
drop policy if exists "Allow inserts for all" on public.evaluations;
drop policy if exists "Allow read activities for all" on public.activities;
drop policy if exists "Allow insert activities for all" on public.activities;
drop policy if exists "Allow update activities for all" on public.activities;
drop policy if exists "Allow delete activities for all" on public.activities;

create policy "Allow read activities for all"
on public.activities
for select
using (true);

create policy "Allow insert activities for all"
on public.activities
for insert
with check (true);

create policy "Allow update activities for all"
on public.activities
for update
using (true)
with check (true);

create policy "Allow delete activities for all"
on public.activities
for delete
using (true);

create policy "Allow insert evaluations for all"
on public.evaluations
for insert
with check (true);

create policy "Allow read evaluations for all"
on public.evaluations
for select
using (true);

grant select, insert, update, delete on public.activities to anon, authenticated;
grant select, insert on public.evaluations to anon, authenticated;
grant select on public.activities_public to anon, authenticated;
grant execute on function public.submit_evaluation_secure(text, text, text, jsonb, integer, integer) to anon, authenticated;

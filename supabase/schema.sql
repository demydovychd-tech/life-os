-- Life OS schema

create table if not exists goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'active' check (status in ('active','done','archived')),
  progress int not null default 0 check (progress between 0 and 100),
  target_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid references goals(id) on delete cascade,
  title text not null,
  done boolean not null default false,
  due_date date,
  created_at timestamptz not null default now()
);

create table if not exists map_nodes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid references goals(id) on delete set null,
  label text not null,
  color text not null default '#8b7cf6',
  pos_x double precision not null default 0,
  pos_y double precision not null default 0,
  parent_id uuid references map_nodes(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table goals enable row level security;
alter table tasks enable row level security;
alter table map_nodes enable row level security;

create policy "own goals" on goals for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own tasks" on tasks for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own map nodes" on map_nodes for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

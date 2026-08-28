-- Run this in Supabase SQL Editor if map_nodes was created before the color column existed.
alter table map_nodes add column if not exists color text not null default '#8b7cf6';

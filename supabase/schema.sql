-- Skema & Row Level Security (RLS) Supabase untuk Undercover: Kasus Kejahatan Siber
-- Jalankan isi file ini di Supabase Dashboard -> SQL Editor -> New query -> Run.

-- 1. Tabel profil pengguna (terhubung ke auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('murid', 'guru')),
  username text not null unique,
  nama text not null,
  kelas text,
  created_at timestamptz not null default now()
);

-- 2. Tabel progres & skor murid
create table if not exists public.student_progress (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  nickname text not null default '',
  current_chapter int not null default 1 check (current_chapter between 1 and 6),
  chapters_done int not null default 0 check (chapters_done between 0 and 6),
  chapter_errors int[] not null default '{0,0,0,0,0,0}',
  score int not null default 100 check (score between 0 and 100),
  status text not null default 'belum' check (status in ('belum', 'main', 'tamat')),
  updated_at timestamptz not null default now()
);

-- 3. Helper cek peran guru tanpa rekursi RLS
create or replace function public.is_guru()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'guru'
  );
$$;

-- 4. Trigger otomatis membuat baris di public.profiles saat user signUp
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(new.raw_user_meta_data->>'role', 'murid');
  v_username text := lower(trim(coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1))));
  v_nama text := trim(coalesce(new.raw_user_meta_data->>'nama', v_username));
  v_kelas text := nullif(trim(coalesce(new.raw_user_meta_data->>'kelas', '')), '');
  v_invite text := trim(coalesce(new.raw_user_meta_data->>'inviteCode', ''));
begin
  if v_role not in ('murid', 'guru') then
    raise exception 'Peran tidak valid';
  end if;

  -- Validasi kode guru di sisi server (ganti 'GURU-UNDERCOVER' sesuai kebutuhan Anda)
  if v_role = 'guru' and v_invite <> '' and v_invite <> 'GURU-UNDERCOVER' then
    raise exception 'Kode guru salah';
  end if;

  insert into public.profiles (id, role, username, nama, kelas)
  values (new.id, v_role, v_username, v_nama, v_kelas);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5. Aktifkan Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.student_progress enable row level security;

-- Policies: profiles
drop policy if exists "profiles_select_own_or_guru" on public.profiles;
create policy "profiles_select_own_or_guru" on public.profiles
  for select using (auth.uid() = id or public.is_guru());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "profiles_delete_guru" on public.profiles;
create policy "profiles_delete_guru" on public.profiles
  for delete using (role = 'murid' and public.is_guru());

-- Policies: student_progress
drop policy if exists "progress_select_own_or_guru" on public.student_progress;
create policy "progress_select_own_or_guru" on public.student_progress
  for select using (auth.uid() = student_id or public.is_guru());

drop policy if exists "progress_insert_own" on public.student_progress;
create policy "progress_insert_own" on public.student_progress
  for insert with check (auth.uid() = student_id);

drop policy if exists "progress_update_own" on public.student_progress;
create policy "progress_update_own" on public.student_progress
  for update using (auth.uid() = student_id) with check (auth.uid() = student_id);

drop policy if exists "progress_delete_guru" on public.student_progress;
create policy "progress_delete_guru" on public.student_progress
  for delete using (public.is_guru());

-- 6. RPC hapus akun murid oleh guru (menghapus auth.users -> cascade ke profiles & student_progress)
create or replace function public.delete_student(target_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_guru() then
    raise exception 'Hanya guru yang dapat menghapus data murid';
  end if;

  if not exists (
    select 1 from public.profiles where id = target_id and role = 'murid'
  ) then
    raise exception 'Akun murid tidak ditemukan';
  end if;

  delete from auth.users where id = target_id;
end;
$$;

revoke all on function public.delete_student(uuid) from public;
grant execute on function public.delete_student(uuid) to authenticated;

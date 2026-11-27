create extension if not exists pgcrypto;

create type public.complaint_status as enum (
  'Submitted', 'Under Review', 'Verified', 'Assigned', 'Work Initiated',
  'In Progress', 'Resolved', 'Closed', 'Rejected', 'Duplicate'
);

create table public.geographic_areas (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  area_type text not null check (area_type in ('district','subdivision','locality','ward')),
  parent_area_id uuid references public.geographic_areas(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (name, area_type, parent_area_id)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  home_area_id uuid references public.geographic_areas(id) on delete set null,
  notification_preferences jsonb not null default '{"in_app":true,"email":false,"push":false}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('moderator','area_admin','platform_admin')),
  area_id uuid references public.geographic_areas(id) on delete cascade,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now(),
  check ((role = 'platform_admin' and area_id is null) or (role <> 'platform_admin' and area_id is not null)),
  unique (user_id, role, area_id)
);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  source_url text not null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.complaint_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_active boolean not null default true
);
insert into public.complaint_categories(name) values
 ('Roads & footpaths'),('Waste & cleanliness'),('Street lighting'),
 ('Water & drainage'),('Parks & public spaces'),('Other');

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  tracking_id text not null unique default ('CV-' || upper(encode(gen_random_bytes(5),'hex'))),
  author_id uuid not null references auth.users(id) on delete restrict,
  title text not null check (char_length(title) between 5 and 100),
  description text not null check (char_length(description) between 10 and 3000),
  category_id uuid not null references public.complaint_categories(id),
  area_id uuid references public.geographic_areas(id),
  locality_label text not null check (char_length(locality_label) between 2 and 120),
  public_latitude numeric(6,2),
  public_longitude numeric(6,2),
  status public.complaint_status not null default 'Submitted',
  rejection_explanation text,
  duplicate_of uuid references public.complaints(id),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((public_latitude is null) = (public_longitude is null)),
  check (public_latitude is null or public_latitude between -90 and 90),
  check (public_longitude is null or public_longitude between -180 and 180),
  check (status <> 'Rejected' or nullif(trim(rejection_explanation),'') is not null),
  check (status <> 'Duplicate' or (duplicate_of is not null and duplicate_of <> id))
);

create table public.complaint_attachments (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg','image/png')),
  byte_size integer not null check (byte_size between 1 and 5242880),
  approved_at timestamptz,
  uploaded_at timestamptz not null default now()
);

create table public.complaint_votes (
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (complaint_id,user_id)
);
create table public.complaint_follows (
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (complaint_id,user_id)
);
create table public.complaint_comments (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete restrict,
  body text not null check (char_length(body) between 1 and 1500),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.complaint_status_history (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  old_status public.complaint_status,
  new_status public.complaint_status not null,
  explanation text,
  actor_id uuid references auth.users(id) on delete set null,
  actor_kind text not null check (actor_kind in ('platform','moderator','authorised_official')),
  is_official_response boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.complaint_assignments (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  department_id uuid references public.departments(id),
  assignee_id uuid references auth.users(id),
  area_id uuid not null references public.geographic_areas(id),
  relationship_verified_at timestamptz,
  assigned_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (relationship_verified_at is not null or (department_id is null and assignee_id is null))
);
create table public.complaint_assignment_private_notes (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.complaint_assignments(id) on delete cascade,
  author_id uuid not null references auth.users(id),
  note text not null check (char_length(note) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.moderation_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  complaint_id uuid references public.complaints(id) on delete cascade,
  comment_id uuid references public.complaint_comments(id) on delete cascade,
  reason text not null check (char_length(reason) between 5 and 500),
  status text not null default 'pending' check (status in ('pending','reviewed','actioned')),
  created_at timestamptz not null default now(),
  check (num_nonnulls(complaint_id,comment_id) = 1)
);
create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  moderation_report_id uuid references public.moderation_reports(id),
  complaint_id uuid references public.complaints(id),
  comment_id uuid references public.complaint_comments(id),
  moderator_id uuid not null references auth.users(id),
  action text not null check (action in ('hide','restore','remove','dismiss')),
  reason text not null check (char_length(reason) between 5 and 500),
  created_at timestamptz not null default now(),
  check (num_nonnulls(complaint_id,comment_id) = 1)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null,
  area_id uuid references public.geographic_areas(id),
  department_id uuid references public.departments(id),
  source_url text not null,
  verified_at timestamptz,
  start_date date,
  expected_end_date date,
  created_at timestamptz not null default now()
);
create table public.project_updates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  progress_percent integer not null check (progress_percent between 0 and 100),
  summary text not null check (char_length(summary) between 1 and 1500),
  source_url text not null,
  author_id uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create table public.project_ratings (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  feedback text check (feedback is null or char_length(feedback) <= 1000),
  created_at timestamptz not null default now(),
  primary key(project_id,user_id)
);
create table public.schemes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text not null,
  publishing_authority text not null,
  source_url text not null,
  published_at date,
  expires_at date,
  last_checked_at timestamptz not null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  publishing_authority text not null,
  source_url text not null,
  published_at date,
  expires_at date,
  last_checked_at timestamptz not null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.volunteer_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferred_area_id uuid references public.geographic_areas(id),
  skills text[] not null default '{}',
  availability text,
  updated_at timestamptz not null default now()
);
create table public.volunteer_opportunities (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  area_id uuid references public.geographic_areas(id),
  schedule text not null,
  eligibility text not null,
  skills text[] not null default '{}',
  is_free_and_voluntary boolean not null default false check (is_free_and_voluntary),
  is_open boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.volunteer_applications (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.volunteer_opportunities(id) on delete cascade,
  applicant_id uuid not null references auth.users(id) on delete cascade,
  message text check (message is null or char_length(message) <= 1000),
  status text not null default 'submitted' check (status in ('submitted','reviewing','accepted','declined','withdrawn')),
  created_at timestamptz not null default now(),
  unique(opportunity_id,applicant_id)
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  message text not null,
  link_path text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.consent_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  consent_type text not null check (consent_type in ('terms','privacy','email_notifications','browser_notifications')),
  version text not null,
  granted boolean not null,
  recorded_at timestamptz not null default now()
);
create table public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_type text not null check (request_type in ('account_deletion','data_export','correction')),
  status text not null default 'pending' check (status in ('pending','processing','completed','rejected')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  area_id uuid references public.geographic_areas(id),
  reason text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index complaints_area_status_created_idx on public.complaints(area_id,status,created_at desc);
create index complaints_author_created_idx on public.complaints(author_id,created_at desc);
create index comments_report_created_idx on public.complaint_comments(complaint_id,created_at);
create index notifications_user_created_idx on public.notifications(user_id,created_at desc);
create index projects_area_idx on public.projects(area_id,created_at desc);

create function public.is_scoped_admin(target_area uuid)
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from public.roles r where r.user_id=auth.uid()
    and (r.role='platform_admin' or (r.role in ('area_admin','moderator') and r.area_id=target_area))
    and (r.role='moderator' or coalesce(auth.jwt()->>'aal','')='aal2')
  );
$$;

create function public.create_profile_for_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,display_name) values(new.id,coalesce(new.raw_user_meta_data->>'display_name',''));
  return new;
end;
$$;
create trigger auth_user_profile after insert on auth.users for each row execute function public.create_profile_for_new_user();

create function public.rate_limit_user_action(action_kind text, max_count integer, window_interval interval)
returns void language plpgsql security definer set search_path=public,auth as $$
declare action_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  if action_kind='complaints' then
    select count(*) into action_count from public.complaints where author_id=auth.uid() and created_at > now()-window_interval;
  elsif action_kind='complaint_comments' then
    select count(*) into action_count from public.complaint_comments where author_id=auth.uid() and created_at > now()-window_interval;
  else
    select count(*) into action_count from public.complaint_votes where user_id=auth.uid() and created_at > now()-window_interval;
  end if;
  if action_count >= max_count then raise exception 'Rate limit reached. Please try again later'; end if;
end;
$$;
create function public.rate_limit_complaints() returns trigger language plpgsql security definer set search_path=public as $$
begin perform public.rate_limit_user_action('complaints',5,interval '1 hour'); return new; end;
$$;
create function public.rate_limit_comments() returns trigger language plpgsql security definer set search_path=public as $$
begin perform public.rate_limit_user_action('complaint_comments',20,interval '1 hour'); return new; end;
$$;
create function public.rate_limit_votes() returns trigger language plpgsql security definer set search_path=public as $$
begin perform public.rate_limit_user_action('complaint_votes',100,interval '1 day'); return new; end;
$$;
create trigger complaint_submit_rate_limit before insert on public.complaints for each row execute function public.rate_limit_complaints();
create trigger complaint_comment_rate_limit before insert on public.complaint_comments for each row execute function public.rate_limit_comments();
create trigger complaint_vote_rate_limit before insert on public.complaint_votes for each row execute function public.rate_limit_votes();

create function public.log_new_complaint()
returns trigger language plpgsql security definer set search_path=public,auth as $$
begin
  insert into public.complaint_status_history(complaint_id,new_status,actor_id,actor_kind)
  values(new.id,'Submitted',auth.uid(),'platform');
  return new;
end;
$$;
create trigger initial_complaint_history after insert on public.complaints for each row execute function public.log_new_complaint();

create function public.record_status_change()
returns trigger language plpgsql security definer set search_path=public,auth as $$
declare next_allowed boolean;
begin
  if new.status is distinct from old.status then
    if not public.is_scoped_admin(old.area_id) then raise exception 'Area-scoped administrator permission required'; end if;
    if old.status in ('Rejected','Duplicate') then raise exception 'Rejected and duplicate reports are terminal statuses'; end if;
    if new.status='Rejected' and nullif(trim(new.rejection_explanation),'') is null then raise exception 'A reason is required to reject a report'; end if;
    if new.status='Duplicate' and (new.duplicate_of is null or nullif(trim(new.rejection_explanation),'') is null) then raise exception 'Link the duplicate and explain the decision'; end if;
    if new.status not in ('Rejected','Duplicate') then
      select case old.status
        when 'Submitted' then new.status='Under Review'
        when 'Under Review' then new.status='Verified'
        when 'Verified' then new.status='Assigned'
        when 'Assigned' then new.status='Work Initiated'
        when 'Work Initiated' then new.status='In Progress'
        when 'In Progress' then new.status='Resolved'
        when 'Resolved' then new.status='Closed'
        else false end into next_allowed;
      if not coalesce(next_allowed,false) then raise exception 'Invalid status transition'; end if;
    end if;
    insert into public.complaint_status_history(complaint_id,old_status,new_status,explanation,actor_id,actor_kind)
    values(new.id,old.status,new.status,coalesce(new.rejection_explanation,'Status updated by platform moderator'),auth.uid(),'moderator');
    insert into public.audit_events(actor_id,action,entity_type,entity_id,area_id,reason)
    values(auth.uid(),'status_changed','complaint',new.id,new.area_id,coalesce(new.rejection_explanation,'Status transition'));
    new.updated_at:=now();
  end if;
  return new;
end;
$$;
create trigger complaints_status_history before update of status on public.complaints for each row execute function public.record_status_change();

create function public.prevent_history_mutation()
returns trigger language plpgsql as $$ begin raise exception 'Status history is immutable'; end; $$;
create trigger immutable_status_history before update or delete on public.complaint_status_history for each row execute function public.prevent_history_mutation();
create function public.prevent_vote_mutation()
returns trigger language plpgsql as $$ begin raise exception 'Support votes cannot be edited or deleted'; end; $$;
create trigger immutable_votes before update or delete on public.complaint_votes for each row execute function public.prevent_vote_mutation();

create function public.public_complaint_support_count(target_complaint uuid)
returns bigint language sql stable security definer set search_path=public as $$
  select count(*) from public.complaint_votes v join public.complaints c on c.id=v.complaint_id
  where v.complaint_id=target_complaint and not c.is_hidden;
$$;

create function public.public_complaint_board()
returns table(
  id uuid,tracking_id text,title text,description text,locality_label text,status text,
  category text,support_count bigint,created_at timestamptz,updated_at timestamptz
) language sql stable security definer set search_path=public as $$
  select c.id,c.tracking_id,c.title,c.description,c.locality_label,c.status::text,cat.name,
    count(v.user_id),c.created_at,c.updated_at
  from public.complaints c
  join public.complaint_categories cat on cat.id=c.category_id
  left join public.complaint_votes v on v.complaint_id=c.id
  where not c.is_hidden
  group by c.id,cat.name
  order by c.created_at desc
  limit 100;
$$;

create function public.submit_complaint(
  p_title text,p_description text,p_category text,p_locality_label text,
  p_public_latitude numeric default null,p_public_longitude numeric default null
) returns text language plpgsql security definer set search_path=public,auth as $$
declare category_key uuid; area_key uuid; tracking_key text;
begin
  if auth.uid() is null then raise exception 'Sign in is required to submit a report'; end if;
  if char_length(trim(p_title)) not between 5 and 100 then raise exception 'Title must be between 5 and 100 characters'; end if;
  if char_length(trim(p_description)) not between 10 and 3000 then raise exception 'Description must be between 10 and 3000 characters'; end if;
  if char_length(trim(p_locality_label)) not between 2 and 120 then raise exception 'Area must be between 2 and 120 characters'; end if;
  if (p_public_latitude is null) <> (p_public_longitude is null) then raise exception 'Provide both coordinates or neither'; end if;
  if p_public_latitude is not null and (p_public_latitude not between -90 and 90 or p_public_longitude not between -180 and 180) then raise exception 'Coordinates are outside allowed bounds'; end if;
  select id into category_key from public.complaint_categories where name=p_category and is_active;
  if category_key is null then raise exception 'Choose an available category'; end if;
  select id into area_key from public.geographic_areas where area_type='locality' and lower(name)=lower(trim(p_locality_label)) limit 1;
  insert into public.complaints(author_id,title,description,category_id,area_id,locality_label,public_latitude,public_longitude)
    values(auth.uid(),trim(p_title),trim(p_description),category_key,area_key,trim(p_locality_label),p_public_latitude,p_public_longitude)
    returning tracking_id into tracking_key;
  return tracking_key;
end;
$$;

create function public.apply_moderation_action()
returns trigger language plpgsql security definer set search_path=public as $$
declare target_area uuid;
begin
  if new.complaint_id is not null then
    select area_id into target_area from public.complaints where id=new.complaint_id;
  else
    select c.area_id into target_area from public.complaint_comments cc join public.complaints c on c.id=cc.complaint_id where cc.id=new.comment_id;
  end if;
  if not public.is_scoped_admin(target_area) then raise exception 'Area-scoped moderator permission required'; end if;
  if new.complaint_id is not null and new.action in ('hide','restore','remove') then
    update public.complaints set is_hidden=(new.action in ('hide','remove')) where id=new.complaint_id;
  elsif new.comment_id is not null and new.action in ('hide','restore','remove') then
    update public.complaint_comments set is_hidden=(new.action in ('hide','remove')) where id=new.comment_id;
  end if;
  insert into public.audit_events(actor_id,action,entity_type,entity_id,area_id,reason)
  values(new.moderator_id,new.action,case when new.complaint_id is not null then 'complaint' else 'comment' end,coalesce(new.complaint_id,new.comment_id),target_area,new.reason);
  return new;
end;
$$;
create trigger moderation_audit after insert on public.moderation_actions for each row execute function public.apply_moderation_action();

alter table public.geographic_areas enable row level security;
alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.departments enable row level security;
alter table public.complaint_categories enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_attachments enable row level security;
alter table public.complaint_votes enable row level security;
alter table public.complaint_follows enable row level security;
alter table public.complaint_comments enable row level security;
alter table public.complaint_status_history enable row level security;
alter table public.complaint_assignments enable row level security;
alter table public.complaint_assignment_private_notes enable row level security;
alter table public.moderation_reports enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.projects enable row level security;
alter table public.project_updates enable row level security;
alter table public.project_ratings enable row level security;
alter table public.schemes enable row level security;
alter table public.announcements enable row level security;
alter table public.volunteer_profiles enable row level security;
alter table public.volunteer_opportunities enable row level security;
alter table public.volunteer_applications enable row level security;
alter table public.notifications enable row level security;
alter table public.consent_records enable row level security;
alter table public.privacy_requests enable row level security;
alter table public.audit_events enable row level security;

create policy areas_public_read on public.geographic_areas for select using(true);
create policy categories_public_read on public.complaint_categories for select using(is_active);
create policy profiles_self_read on public.profiles for select using(id=auth.uid());
create policy profiles_self_update on public.profiles for update using(id=auth.uid()) with check(id=auth.uid());
create policy roles_self_read on public.roles for select using(user_id=auth.uid());
create policy departments_public_verified_read on public.departments for select using(verified_at is not null);
create policy complaints_public_read on public.complaints for select using(not is_hidden);
create policy complaints_author_read on public.complaints for select using(author_id=auth.uid());
create policy complaints_admin_read on public.complaints for select using(public.is_scoped_admin(area_id));
create policy complaints_admin_update on public.complaints for update using(public.is_scoped_admin(area_id)) with check(public.is_scoped_admin(area_id));
create policy attachments_approved_public_read on public.complaint_attachments for select using(approved_at is not null and exists(select 1 from public.complaints c where c.id=complaint_id and not c.is_hidden));
create policy attachments_owner_read on public.complaint_attachments for select using(exists(select 1 from public.complaints c where c.id=complaint_id and c.author_id=auth.uid()));
create policy votes_owner_insert on public.complaint_votes for insert with check(user_id=auth.uid());
create policy follows_owner_all on public.complaint_follows for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy comments_public_read on public.complaint_comments for select using(not is_hidden and exists(select 1 from public.complaints c where c.id=complaint_id and not c.is_hidden));
create policy comments_owner_insert on public.complaint_comments for insert with check(author_id=auth.uid());
create policy comments_admin_read on public.complaint_comments for select using(exists(select 1 from public.complaints c where c.id=complaint_id and public.is_scoped_admin(c.area_id)));
create policy history_public_read on public.complaint_status_history for select using(exists(select 1 from public.complaints c where c.id=complaint_id and (not c.is_hidden or c.author_id=auth.uid())));
create policy assignments_verified_public_read on public.complaint_assignments for select using(relationship_verified_at is not null);
create policy assignment_notes_admin_read on public.complaint_assignment_private_notes for select using(exists(select 1 from public.complaint_assignments a where a.id=assignment_id and public.is_scoped_admin(a.area_id)));
create policy assignment_notes_admin_insert on public.complaint_assignment_private_notes for insert with check(author_id=auth.uid() and exists(select 1 from public.complaint_assignments a where a.id=assignment_id and public.is_scoped_admin(a.area_id)));
create policy moderation_report_owner_insert on public.moderation_reports for insert with check(reporter_id=auth.uid());
create policy moderation_report_admin_read on public.moderation_reports for select using(
  exists(select 1 from public.complaints c where c.id=complaint_id and public.is_scoped_admin(c.area_id))
  or exists(select 1 from public.complaint_comments cc join public.complaints c on c.id=cc.complaint_id where cc.id=comment_id and public.is_scoped_admin(c.area_id))
);
create policy moderation_actions_admin_insert on public.moderation_actions for insert with check(moderator_id=auth.uid());
create policy moderation_actions_admin_read on public.moderation_actions for select using(
  exists(select 1 from public.complaints c where c.id=complaint_id and public.is_scoped_admin(c.area_id))
  or exists(select 1 from public.complaint_comments cc join public.complaints c on c.id=cc.complaint_id where cc.id=comment_id and public.is_scoped_admin(c.area_id))
);
create policy projects_public_read on public.projects for select using(true);
create policy project_updates_public_read on public.project_updates for select using(true);
create policy ratings_public_read on public.project_ratings for select using(true);
create policy ratings_owner_insert on public.project_ratings for insert with check(user_id=auth.uid());
create policy schemes_public_read on public.schemes for select using(true);
create policy announcements_public_read on public.announcements for select using(true);
create policy volunteer_profiles_self_all on public.volunteer_profiles for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy opportunities_public_read on public.volunteer_opportunities for select using(is_open and is_free_and_voluntary);
create policy applications_self_all on public.volunteer_applications for all using(applicant_id=auth.uid()) with check(applicant_id=auth.uid());
create policy notifications_self_all on public.notifications for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy consents_self_read on public.consent_records for select using(user_id=auth.uid());
create policy consents_self_insert on public.consent_records for insert with check(user_id=auth.uid());
create policy privacy_requests_self_all on public.privacy_requests for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy audit_admin_read on public.audit_events for select using(public.is_scoped_admin(area_id));

revoke all on all tables in schema public from anon,authenticated;
grant select on public.geographic_areas,public.complaint_categories,public.projects,public.project_updates,public.project_ratings,public.schemes,public.announcements,public.volunteer_opportunities to anon,authenticated;
grant select(id,tracking_id,title,description,category_id,locality_label,public_latitude,public_longitude,status,created_at,updated_at) on public.complaints to anon,authenticated;
grant select(id,complaint_id,body,created_at) on public.complaint_comments to anon,authenticated;
grant select(id,complaint_id,old_status,new_status,explanation,actor_kind,is_official_response,created_at) on public.complaint_status_history to anon,authenticated;
grant select(id,name,source_url,verified_at) on public.departments to anon,authenticated;
grant select on public.profiles,public.roles,public.complaint_follows,public.notifications,public.consent_records,public.privacy_requests to authenticated;
grant update(display_name,home_area_id,notification_preferences,updated_at) on public.profiles to authenticated;
grant insert on public.complaint_votes,public.complaint_follows,public.project_ratings,public.volunteer_applications,public.consent_records to authenticated;
grant insert(complaint_id,author_id,body) on public.complaint_comments to authenticated;
grant insert(reporter_id,complaint_id,comment_id,reason) on public.moderation_reports to authenticated;
grant insert(user_id,request_type) on public.privacy_requests to authenticated;
grant delete on public.complaint_follows to authenticated;
grant select(complaint_id,department_id,area_id,relationship_verified_at,created_at) on public.complaint_assignments to authenticated;
grant select,insert on public.complaint_assignment_private_notes to authenticated;
grant select on public.complaint_votes to authenticated;
grant update(status,rejection_explanation,duplicate_of) on public.complaints to authenticated;
grant insert on public.moderation_actions to authenticated;
grant select on public.moderation_reports,public.moderation_actions,public.audit_events,public.complaint_assignments to authenticated;
grant execute on function public.submit_complaint(text,text,text,text,numeric,numeric) to authenticated;
grant execute on function public.public_complaint_support_count(uuid) to anon,authenticated;
grant execute on function public.public_complaint_board() to anon,authenticated;
revoke execute on function public.submit_complaint(text,text,text,text,numeric,numeric) from public,anon;
revoke execute on function public.rate_limit_user_action(text,integer,interval) from public,anon,authenticated;
revoke execute on function public.is_scoped_admin(uuid) from public,anon;
grant execute on function public.is_scoped_admin(uuid) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('civic-evidence','civic-evidence',false,5242880,array['image/jpeg','image/png'])
on conflict(id) do nothing;
create policy evidence_owner_upload on storage.objects for insert to authenticated
with check(bucket_id='civic-evidence' and (storage.foldername(name))[1]=auth.uid()::text);
create policy evidence_owner_read on storage.objects for select to authenticated
using(bucket_id='civic-evidence' and (storage.foldername(name))[1]=auth.uid()::text);

comment on table public.complaints is 'Citizen reports are not official government complaints. Public coordinates are approximate.';
comment on table public.complaint_status_history is 'Append-only status log; clients have no mutation privileges.';
comment on table public.complaint_assignments is 'Private notes are excluded from public reads; only verified relationships may be displayed.';
comment on table public.audit_events is 'Privileged actions audit log. Configure immutable retention in the hosting environment.';

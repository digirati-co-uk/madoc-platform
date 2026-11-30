create table madoc_project_export_run (
    id uuid primary key,
    site_id integer not null,
    project_id integer not null,
    user_id integer not null,
    task_id text unique,
    created_at timestamptz not null default now(),
    started_at timestamptz,
    finished_at timestamptz,
    staging_released_at timestamptz,
    retry_of uuid references madoc_project_export_run(id) on delete set null,
    request jsonb not null,
    inventory_ready boolean not null default false
);

create table madoc_project_export_work (
    id integer generated always as identity primary key,
    run_id uuid not null references madoc_project_export_run(id) on delete cascade,
    subject_type text not null,
    subject_id integer not null,
    parent_id integer not null,
    item_index integer not null default 0,
    format_index integer not null,
    generated_key text not null default '',
    override jsonb,
    result text,
    error jsonb,
    unique (run_id, subject_type, subject_id, parent_id, format_index, generated_key)
);

create index madoc_project_export_work_pending on madoc_project_export_work (run_id, id)
    where result is null;

create table madoc_project_export_file (
    run_id uuid not null references madoc_project_export_run(id) on delete cascade,
    work_id integer not null references madoc_project_export_work(id) on delete cascade,
    path text not null,
    disk_path text not null,
    primary key (run_id, path)
);

create index madoc_project_export_model_keyset
    on capture_model (site_id, derived_from, id);

create index madoc_project_export_canvas_order
    on madoc_project_export_work (run_id, parent_id, item_index, subject_id)
    where subject_type = 'canvas' and format_index = 0;

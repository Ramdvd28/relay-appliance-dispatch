create table if not exists customers(id int primary key, name text not null, opted_out boolean not null default false);
create table if not exists technicians(id int primary key, name text not null);
create table if not exists visits(
 id int primary key, customer int references customers not null,
 appliance text not null, area text not null, status text not null default 'Booked',
 version int not null default 0, reason text not null default 'Original booking',
 human boolean not null default false);
create table if not exists waiting_list(
 visit int primary key references visits, priority int unique not null, authorized boolean not null);
create table if not exists schedule(
 visit int primary key references visits, technician int references technicians not null,
 day date not null, slot int not null check(slot in (9,11,14,16)),
 unique(technician,day,slot));
create table if not exists call_responses(
 event uuid primary key, visit int references visits not null, dtmf text not null,
 received timestamptz not null default now(), request jsonb not null,
 result jsonb not null, delivered boolean not null default false);

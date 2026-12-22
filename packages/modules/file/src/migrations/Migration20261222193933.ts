import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261222193933 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "asset" drop constraint if exists "asset_provider_id_file_id_unique";`);
    this.addSql(`create table if not exists "asset" ("id" text not null, "file_id" text not null, "provider_id" text not null, "url" text not null, "filename" text not null, "mime_type" text not null, "size" integer not null, "access" text check ("access" in ('public', 'private')) not null default 'public', "alt_text" text null, "metadata" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "asset_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_asset_deleted_at" ON "asset" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_asset_url" ON "asset" ("url") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_asset_provider_id_file_id_unique" ON "asset" ("provider_id", "file_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "asset" cascade;`);
  }

}

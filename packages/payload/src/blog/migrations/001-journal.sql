CREATE TYPE "payload"."enum_blog_authors_kind" AS ENUM('person', 'organization');
CREATE TYPE "payload"."enum_blog_authors_status" AS ENUM('draft', 'published');
CREATE TYPE "payload"."enum__blog_authors_v_version_kind" AS ENUM('person', 'organization');
CREATE TYPE "payload"."enum__blog_authors_v_version_status" AS ENUM('draft', 'published');
CREATE TYPE "payload"."enum_blog_posts_status" AS ENUM('draft', 'published');
CREATE TYPE "payload"."enum__blog_posts_v_version_status" AS ENUM('draft', 'published');
CREATE TABLE "payload"."blog_authors" (
	"id" serial PRIMARY KEY NOT NULL,
	"display_name" varchar,
	"slug" varchar,
	"kind" "payload"."enum_blog_authors_kind",
	"display_role" varchar,
	"bio" varchar,
	"website" varchar,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"_status" "payload"."enum_blog_authors_status" DEFAULT 'draft'
);

CREATE TABLE "payload"."blog_authors_rels" (
	"id" serial PRIMARY KEY NOT NULL,
	"order" integer,
	"parent_id" integer NOT NULL,
	"path" varchar NOT NULL,
	"users_id" integer,
	"service_accounts_id" integer
);

CREATE TABLE "payload"."_blog_authors_v" (
	"id" serial PRIMARY KEY NOT NULL,
	"parent_id" integer,
	"version_display_name" varchar,
	"version_slug" varchar,
	"version_kind" "payload"."enum__blog_authors_v_version_kind",
	"version_display_role" varchar,
	"version_bio" varchar,
	"version_website" varchar,
	"version_updated_at" timestamp(3) with time zone,
	"version_created_at" timestamp(3) with time zone,
	"version__status" "payload"."enum__blog_authors_v_version_status" DEFAULT 'draft',
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"latest" boolean,
	"autosave" boolean
);

CREATE TABLE "payload"."_blog_authors_v_rels" (
	"id" serial PRIMARY KEY NOT NULL,
	"order" integer,
	"parent_id" integer NOT NULL,
	"path" varchar NOT NULL,
	"users_id" integer,
	"service_accounts_id" integer
);

CREATE TABLE "payload"."blog_posts_sections" (
	"_order" integer NOT NULL,
	"_parent_id" integer NOT NULL,
	"id" serial PRIMARY KEY NOT NULL,
	"_uuid" varchar,
	"heading" varchar,
	"paragraph" varchar,
	"inline_format" jsonb
);

CREATE TABLE "payload"."blog_posts" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar,
	"slug" varchar,
	"deck" varchar,
	"excerpt" varchar,
	"language" varchar DEFAULT 'en',
	"published_at" timestamp(3) with time zone,
	"content_modified_at" timestamp(3) with time zone,
	"approved_fingerprint" varchar,
	"discussion_locked" boolean DEFAULT false,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"_status" "payload"."enum_blog_posts_status" DEFAULT 'draft'
);

CREATE TABLE "payload"."blog_posts_rels" (
	"id" serial PRIMARY KEY NOT NULL,
	"order" integer,
	"parent_id" integer NOT NULL,
	"path" varchar NOT NULL,
	"blog_authors_id" integer,
	"users_id" integer,
	"service_accounts_id" integer
);

CREATE TABLE "payload"."_blog_posts_v_version_sections" (
	"_order" integer NOT NULL,
	"_parent_id" integer NOT NULL,
	"id" serial PRIMARY KEY NOT NULL,
	"heading" varchar,
	"paragraph" varchar,
	"inline_format" jsonb,
	"_uuid" varchar
);

CREATE TABLE "payload"."_blog_posts_v" (
	"id" serial PRIMARY KEY NOT NULL,
	"parent_id" integer,
	"version_title" varchar,
	"version_slug" varchar,
	"version_deck" varchar,
	"version_excerpt" varchar,
	"version_language" varchar DEFAULT 'en',
	"version_published_at" timestamp(3) with time zone,
	"version_content_modified_at" timestamp(3) with time zone,
	"version_approved_fingerprint" varchar,
	"version_discussion_locked" boolean DEFAULT false,
	"version_updated_at" timestamp(3) with time zone,
	"version_created_at" timestamp(3) with time zone,
	"version__status" "payload"."enum__blog_posts_v_version_status" DEFAULT 'draft',
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"latest" boolean,
	"autosave" boolean
);

CREATE TABLE "payload"."_blog_posts_v_rels" (
	"id" serial PRIMARY KEY NOT NULL,
	"order" integer,
	"parent_id" integer NOT NULL,
	"path" varchar NOT NULL,
	"blog_authors_id" integer,
	"users_id" integer,
	"service_accounts_id" integer
);

CREATE TABLE "payload"."blog_comments" (
	"id" serial PRIMARY KEY NOT NULL,
	"post_id" integer NOT NULL,
	"author_id" integer NOT NULL,
	"parent_id" integer,
	"root_id" integer,
	"depth" numeric NOT NULL,
	"body" varchar NOT NULL,
	"request_id" varchar NOT NULL,
	"hidden" boolean DEFAULT false,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "payload"."blog_comments_rels" (
	"id" serial PRIMARY KEY NOT NULL,
	"order" integer,
	"parent_id" integer NOT NULL,
	"path" varchar NOT NULL,
	"users_id" integer,
	"service_accounts_id" integer
);

CREATE TABLE "payload"."_blog_comments_v" (
	"id" serial PRIMARY KEY NOT NULL,
	"parent_id" integer,
	"version_post_id" integer NOT NULL,
	"version_author_id" integer NOT NULL,
	"version_parent_id" integer,
	"version_root_id" integer,
	"version_depth" numeric NOT NULL,
	"version_body" varchar NOT NULL,
	"version_request_id" varchar NOT NULL,
	"version_hidden" boolean DEFAULT false,
	"version_updated_at" timestamp(3) with time zone,
	"version_created_at" timestamp(3) with time zone,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "payload"."_blog_comments_v_rels" (
	"id" serial PRIMARY KEY NOT NULL,
	"order" integer,
	"parent_id" integer NOT NULL,
	"path" varchar NOT NULL,
	"users_id" integer,
	"service_accounts_id" integer
);

ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "blog_authors_id" integer;
ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "blog_posts_id" integer;
ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "blog_comments_id" integer;
ALTER TABLE "payload"."blog_authors_rels" ADD CONSTRAINT "blog_authors_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."blog_authors"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."blog_authors_rels" ADD CONSTRAINT "blog_authors_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."blog_authors_rels" ADD CONSTRAINT "blog_authors_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."_blog_authors_v" ADD CONSTRAINT "_blog_authors_v_parent_id_blog_authors_id_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."blog_authors"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "payload"."_blog_authors_v_rels" ADD CONSTRAINT "_blog_authors_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."_blog_authors_v"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."_blog_authors_v_rels" ADD CONSTRAINT "_blog_authors_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."_blog_authors_v_rels" ADD CONSTRAINT "_blog_authors_v_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."blog_posts_sections" ADD CONSTRAINT "blog_posts_sections_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."blog_posts_rels" ADD CONSTRAINT "blog_posts_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."blog_posts_rels" ADD CONSTRAINT "blog_posts_rels_blog_authors_fk" FOREIGN KEY ("blog_authors_id") REFERENCES "payload"."blog_authors"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."blog_posts_rels" ADD CONSTRAINT "blog_posts_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."blog_posts_rels" ADD CONSTRAINT "blog_posts_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."_blog_posts_v_version_sections" ADD CONSTRAINT "_blog_posts_v_version_sections_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_blog_posts_v"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."_blog_posts_v" ADD CONSTRAINT "_blog_posts_v_parent_id_blog_posts_id_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."blog_posts"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "payload"."_blog_posts_v_rels" ADD CONSTRAINT "_blog_posts_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."_blog_posts_v"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."_blog_posts_v_rels" ADD CONSTRAINT "_blog_posts_v_rels_blog_authors_fk" FOREIGN KEY ("blog_authors_id") REFERENCES "payload"."blog_authors"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."_blog_posts_v_rels" ADD CONSTRAINT "_blog_posts_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."_blog_posts_v_rels" ADD CONSTRAINT "_blog_posts_v_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."blog_comments" ADD CONSTRAINT "blog_comments_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "payload"."blog_posts"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "payload"."blog_comments" ADD CONSTRAINT "blog_comments_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "payload"."blog_comments" ADD CONSTRAINT "blog_comments_parent_id_blog_comments_id_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."blog_comments"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "payload"."blog_comments" ADD CONSTRAINT "blog_comments_root_id_blog_comments_id_fk" FOREIGN KEY ("root_id") REFERENCES "payload"."blog_comments"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "payload"."blog_comments_rels" ADD CONSTRAINT "blog_comments_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."blog_comments"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."blog_comments_rels" ADD CONSTRAINT "blog_comments_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."blog_comments_rels" ADD CONSTRAINT "blog_comments_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."_blog_comments_v" ADD CONSTRAINT "_blog_comments_v_parent_id_blog_comments_id_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."blog_comments"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "payload"."_blog_comments_v" ADD CONSTRAINT "_blog_comments_v_version_post_id_blog_posts_id_fk" FOREIGN KEY ("version_post_id") REFERENCES "payload"."blog_posts"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "payload"."_blog_comments_v" ADD CONSTRAINT "_blog_comments_v_version_author_id_users_id_fk" FOREIGN KEY ("version_author_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "payload"."_blog_comments_v" ADD CONSTRAINT "_blog_comments_v_version_parent_id_blog_comments_id_fk" FOREIGN KEY ("version_parent_id") REFERENCES "payload"."blog_comments"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "payload"."_blog_comments_v" ADD CONSTRAINT "_blog_comments_v_version_root_id_blog_comments_id_fk" FOREIGN KEY ("version_root_id") REFERENCES "payload"."blog_comments"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "payload"."_blog_comments_v_rels" ADD CONSTRAINT "_blog_comments_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."_blog_comments_v"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."_blog_comments_v_rels" ADD CONSTRAINT "_blog_comments_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."_blog_comments_v_rels" ADD CONSTRAINT "_blog_comments_v_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
CREATE UNIQUE INDEX "blog_authors_slug_idx" ON "payload"."blog_authors" USING btree ("slug");
CREATE INDEX "blog_authors_updated_at_idx" ON "payload"."blog_authors" USING btree ("updated_at");
CREATE INDEX "blog_authors_created_at_idx" ON "payload"."blog_authors" USING btree ("created_at");
CREATE INDEX "blog_authors__status_idx" ON "payload"."blog_authors" USING btree ("_status");
CREATE INDEX "blog_authors_rels_order_idx" ON "payload"."blog_authors_rels" USING btree ("order");
CREATE INDEX "blog_authors_rels_parent_idx" ON "payload"."blog_authors_rels" USING btree ("parent_id");
CREATE INDEX "blog_authors_rels_path_idx" ON "payload"."blog_authors_rels" USING btree ("path");
CREATE INDEX "blog_authors_rels_users_id_idx" ON "payload"."blog_authors_rels" USING btree ("users_id");
CREATE INDEX "blog_authors_rels_service_accounts_id_idx" ON "payload"."blog_authors_rels" USING btree ("service_accounts_id");
CREATE INDEX "_blog_authors_v_parent_idx" ON "payload"."_blog_authors_v" USING btree ("parent_id");
CREATE INDEX "_blog_authors_v_version_version_slug_idx" ON "payload"."_blog_authors_v" USING btree ("version_slug");
CREATE INDEX "_blog_authors_v_version_version_updated_at_idx" ON "payload"."_blog_authors_v" USING btree ("version_updated_at");
CREATE INDEX "_blog_authors_v_version_version_created_at_idx" ON "payload"."_blog_authors_v" USING btree ("version_created_at");
CREATE INDEX "_blog_authors_v_version_version__status_idx" ON "payload"."_blog_authors_v" USING btree ("version__status");
CREATE INDEX "_blog_authors_v_created_at_idx" ON "payload"."_blog_authors_v" USING btree ("created_at");
CREATE INDEX "_blog_authors_v_updated_at_idx" ON "payload"."_blog_authors_v" USING btree ("updated_at");
CREATE INDEX "_blog_authors_v_latest_idx" ON "payload"."_blog_authors_v" USING btree ("latest");
CREATE INDEX "_blog_authors_v_autosave_idx" ON "payload"."_blog_authors_v" USING btree ("autosave");
CREATE INDEX "_blog_authors_v_rels_order_idx" ON "payload"."_blog_authors_v_rels" USING btree ("order");
CREATE INDEX "_blog_authors_v_rels_parent_idx" ON "payload"."_blog_authors_v_rels" USING btree ("parent_id");
CREATE INDEX "_blog_authors_v_rels_path_idx" ON "payload"."_blog_authors_v_rels" USING btree ("path");
CREATE INDEX "_blog_authors_v_rels_users_id_idx" ON "payload"."_blog_authors_v_rels" USING btree ("users_id");
CREATE INDEX "_blog_authors_v_rels_service_accounts_id_idx" ON "payload"."_blog_authors_v_rels" USING btree ("service_accounts_id");
CREATE UNIQUE INDEX "blog_posts_sections_parent_uuid_idx" ON "payload"."blog_posts_sections" USING btree ("_parent_id","_uuid");
CREATE INDEX "blog_posts_sections_order_idx" ON "payload"."blog_posts_sections" USING btree ("_order");
CREATE INDEX "blog_posts_sections_parent_id_idx" ON "payload"."blog_posts_sections" USING btree ("_parent_id");
CREATE UNIQUE INDEX "blog_posts_slug_idx" ON "payload"."blog_posts" USING btree ("slug");
CREATE INDEX "blog_posts_published_at_idx" ON "payload"."blog_posts" USING btree ("published_at");
CREATE INDEX "blog_posts_updated_at_idx" ON "payload"."blog_posts" USING btree ("updated_at");
CREATE INDEX "blog_posts_created_at_idx" ON "payload"."blog_posts" USING btree ("created_at");
CREATE INDEX "blog_posts__status_idx" ON "payload"."blog_posts" USING btree ("_status");
CREATE INDEX "blog_posts_rels_order_idx" ON "payload"."blog_posts_rels" USING btree ("order");
CREATE INDEX "blog_posts_rels_parent_idx" ON "payload"."blog_posts_rels" USING btree ("parent_id");
CREATE INDEX "blog_posts_rels_path_idx" ON "payload"."blog_posts_rels" USING btree ("path");
CREATE INDEX "blog_posts_rels_blog_authors_id_idx" ON "payload"."blog_posts_rels" USING btree ("blog_authors_id");
CREATE INDEX "blog_posts_rels_users_id_idx" ON "payload"."blog_posts_rels" USING btree ("users_id");
CREATE INDEX "blog_posts_rels_service_accounts_id_idx" ON "payload"."blog_posts_rels" USING btree ("service_accounts_id");
CREATE INDEX "_blog_posts_v_version_sections_order_idx" ON "payload"."_blog_posts_v_version_sections" USING btree ("_order");
CREATE INDEX "_blog_posts_v_version_sections_parent_id_idx" ON "payload"."_blog_posts_v_version_sections" USING btree ("_parent_id");
CREATE INDEX "_blog_posts_v_parent_idx" ON "payload"."_blog_posts_v" USING btree ("parent_id");
CREATE INDEX "_blog_posts_v_version_version_slug_idx" ON "payload"."_blog_posts_v" USING btree ("version_slug");
CREATE INDEX "_blog_posts_v_version_version_published_at_idx" ON "payload"."_blog_posts_v" USING btree ("version_published_at");
CREATE INDEX "_blog_posts_v_version_version_updated_at_idx" ON "payload"."_blog_posts_v" USING btree ("version_updated_at");
CREATE INDEX "_blog_posts_v_version_version_created_at_idx" ON "payload"."_blog_posts_v" USING btree ("version_created_at");
CREATE INDEX "_blog_posts_v_version_version__status_idx" ON "payload"."_blog_posts_v" USING btree ("version__status");
CREATE INDEX "_blog_posts_v_created_at_idx" ON "payload"."_blog_posts_v" USING btree ("created_at");
CREATE INDEX "_blog_posts_v_updated_at_idx" ON "payload"."_blog_posts_v" USING btree ("updated_at");
CREATE INDEX "_blog_posts_v_latest_idx" ON "payload"."_blog_posts_v" USING btree ("latest");
CREATE INDEX "_blog_posts_v_autosave_idx" ON "payload"."_blog_posts_v" USING btree ("autosave");
CREATE INDEX "_blog_posts_v_rels_order_idx" ON "payload"."_blog_posts_v_rels" USING btree ("order");
CREATE INDEX "_blog_posts_v_rels_parent_idx" ON "payload"."_blog_posts_v_rels" USING btree ("parent_id");
CREATE INDEX "_blog_posts_v_rels_path_idx" ON "payload"."_blog_posts_v_rels" USING btree ("path");
CREATE INDEX "_blog_posts_v_rels_blog_authors_id_idx" ON "payload"."_blog_posts_v_rels" USING btree ("blog_authors_id");
CREATE INDEX "_blog_posts_v_rels_users_id_idx" ON "payload"."_blog_posts_v_rels" USING btree ("users_id");
CREATE INDEX "_blog_posts_v_rels_service_accounts_id_idx" ON "payload"."_blog_posts_v_rels" USING btree ("service_accounts_id");
CREATE INDEX "blog_comments_post_idx" ON "payload"."blog_comments" USING btree ("post_id");
CREATE INDEX "blog_comments_author_idx" ON "payload"."blog_comments" USING btree ("author_id");
CREATE INDEX "blog_comments_parent_idx" ON "payload"."blog_comments" USING btree ("parent_id");
CREATE INDEX "blog_comments_root_idx" ON "payload"."blog_comments" USING btree ("root_id");
CREATE INDEX "blog_comments_request_id_idx" ON "payload"."blog_comments" USING btree ("request_id");
CREATE INDEX "blog_comments_hidden_idx" ON "payload"."blog_comments" USING btree ("hidden");
CREATE INDEX "blog_comments_updated_at_idx" ON "payload"."blog_comments" USING btree ("updated_at");
CREATE INDEX "blog_comments_created_at_idx" ON "payload"."blog_comments" USING btree ("created_at");
CREATE INDEX "blog_comments_rels_order_idx" ON "payload"."blog_comments_rels" USING btree ("order");
CREATE INDEX "blog_comments_rels_parent_idx" ON "payload"."blog_comments_rels" USING btree ("parent_id");
CREATE INDEX "blog_comments_rels_path_idx" ON "payload"."blog_comments_rels" USING btree ("path");
CREATE INDEX "blog_comments_rels_users_id_idx" ON "payload"."blog_comments_rels" USING btree ("users_id");
CREATE INDEX "blog_comments_rels_service_accounts_id_idx" ON "payload"."blog_comments_rels" USING btree ("service_accounts_id");
CREATE INDEX "_blog_comments_v_parent_idx" ON "payload"."_blog_comments_v" USING btree ("parent_id");
CREATE INDEX "_blog_comments_v_version_version_post_idx" ON "payload"."_blog_comments_v" USING btree ("version_post_id");
CREATE INDEX "_blog_comments_v_version_version_author_idx" ON "payload"."_blog_comments_v" USING btree ("version_author_id");
CREATE INDEX "_blog_comments_v_version_version_parent_idx" ON "payload"."_blog_comments_v" USING btree ("version_parent_id");
CREATE INDEX "_blog_comments_v_version_version_root_idx" ON "payload"."_blog_comments_v" USING btree ("version_root_id");
CREATE INDEX "_blog_comments_v_version_version_request_id_idx" ON "payload"."_blog_comments_v" USING btree ("version_request_id");
CREATE INDEX "_blog_comments_v_version_version_hidden_idx" ON "payload"."_blog_comments_v" USING btree ("version_hidden");
CREATE INDEX "_blog_comments_v_version_version_updated_at_idx" ON "payload"."_blog_comments_v" USING btree ("version_updated_at");
CREATE INDEX "_blog_comments_v_version_version_created_at_idx" ON "payload"."_blog_comments_v" USING btree ("version_created_at");
CREATE INDEX "_blog_comments_v_created_at_idx" ON "payload"."_blog_comments_v" USING btree ("created_at");
CREATE INDEX "_blog_comments_v_updated_at_idx" ON "payload"."_blog_comments_v" USING btree ("updated_at");
CREATE INDEX "_blog_comments_v_rels_order_idx" ON "payload"."_blog_comments_v_rels" USING btree ("order");
CREATE INDEX "_blog_comments_v_rels_parent_idx" ON "payload"."_blog_comments_v_rels" USING btree ("parent_id");
CREATE INDEX "_blog_comments_v_rels_path_idx" ON "payload"."_blog_comments_v_rels" USING btree ("path");
CREATE INDEX "_blog_comments_v_rels_users_id_idx" ON "payload"."_blog_comments_v_rels" USING btree ("users_id");
CREATE INDEX "_blog_comments_v_rels_service_accounts_id_idx" ON "payload"."_blog_comments_v_rels" USING btree ("service_accounts_id");
ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_blog_authors_fk" FOREIGN KEY ("blog_authors_id") REFERENCES "payload"."blog_authors"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_blog_posts_fk" FOREIGN KEY ("blog_posts_id") REFERENCES "payload"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_blog_comments_fk" FOREIGN KEY ("blog_comments_id") REFERENCES "payload"."blog_comments"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "payload_locked_documents_rels_blog_authors_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("blog_authors_id");
CREATE INDEX "payload_locked_documents_rels_blog_posts_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("blog_posts_id");
CREATE INDEX "payload_locked_documents_rels_blog_comments_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("blog_comments_id");
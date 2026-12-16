CREATE TYPE "public"."buyer_type" AS ENUM('recycler', 'aggregator', 'pro', 'composter', 'other');--> statement-breakpoint
CREATE TYPE "public"."material_group" AS ENUM('organic', 'paper', 'plastics', 'glass', 'metals', 'other', 'residual');--> statement-breakpoint
CREATE TYPE "public"."site_type" AS ENUM('mrf', 'dumpsite', 'collection_point', 'office');--> statement-breakpoint
CREATE TYPE "public"."vehicle_owner" AS ENUM('county', 'cbo', 'private', 'cooperative');--> statement-breakpoint
CREATE TYPE "public"."vehicle_type" AS ENUM('truck', 'tractor', 'tuk_tuk', 'handcart', 'other');--> statement-breakpoint
CREATE TABLE "buyer" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"type" "buyer_type" NOT NULL,
	"contact_person" text,
	"phone" text,
	"kra_pin" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_id" uuid,
	"updated_by_id" uuid
);
--> statement-breakpoint
CREATE TABLE "buyer_material" (
	"buyer_id" uuid NOT NULL,
	"material_id" uuid NOT NULL,
	CONSTRAINT "buyer_material_buyer_id_material_id_pk" PRIMARY KEY("buyer_id","material_id")
);
--> statement-breakpoint
CREATE TABLE "material_category" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"name_sw" text,
	"group" "material_group" NOT NULL,
	"is_recyclable" boolean DEFAULT true NOT NULL,
	"is_organic" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_id" uuid,
	"updated_by_id" uuid
);
--> statement-breakpoint
CREATE TABLE "site" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"type" "site_type" NOT NULL,
	"sub_county_id" uuid,
	"ward_id" uuid,
	"gps_lat" numeric(9, 6),
	"gps_lng" numeric(9, 6),
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_id" uuid,
	"updated_by_id" uuid,
	CONSTRAINT "site_gps_lat_ck" CHECK ("site"."gps_lat" is null or "site"."gps_lat" between -90 and 90),
	CONSTRAINT "site_gps_lng_ck" CHECK ("site"."gps_lng" is null or "site"."gps_lng" between -180 and 180),
	CONSTRAINT "site_gps_pair_ck" CHECK (("site"."gps_lat" is null) = ("site"."gps_lng" is null))
);
--> statement-breakpoint
CREATE TABLE "sub_county" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_id" uuid,
	"updated_by_id" uuid
);
--> statement-breakpoint
CREATE TABLE "vehicle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration" text NOT NULL,
	"type" "vehicle_type" NOT NULL,
	"owner" "vehicle_owner" NOT NULL,
	"capacity_kg" numeric(12, 2),
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_id" uuid,
	"updated_by_id" uuid,
	CONSTRAINT "vehicle_capacity_ck" CHECK ("vehicle"."capacity_kg" is null or "vehicle"."capacity_kg" > 0)
);
--> statement-breakpoint
CREATE TABLE "ward" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sub_county_id" uuid NOT NULL,
	"name" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_id" uuid,
	"updated_by_id" uuid
);
--> statement-breakpoint
ALTER TABLE "app_user" ADD COLUMN "site_id" uuid;--> statement-breakpoint
ALTER TABLE "buyer_material" ADD CONSTRAINT "buyer_material_buyer_id_buyer_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."buyer"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "buyer_material" ADD CONSTRAINT "buyer_material_material_id_material_category_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."material_category"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site" ADD CONSTRAINT "site_sub_county_id_sub_county_id_fk" FOREIGN KEY ("sub_county_id") REFERENCES "public"."sub_county"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site" ADD CONSTRAINT "site_ward_id_ward_id_fk" FOREIGN KEY ("ward_id") REFERENCES "public"."ward"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ward" ADD CONSTRAINT "ward_sub_county_id_sub_county_id_fk" FOREIGN KEY ("sub_county_id") REFERENCES "public"."sub_county"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "buyer_name_uq" ON "buyer" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "material_category_code_uq" ON "material_category" USING btree ("code");--> statement-breakpoint
CREATE INDEX "material_category_sort_idx" ON "material_category" USING btree ("sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "site_name_uq" ON "site" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "sub_county_name_uq" ON "sub_county" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "vehicle_registration_uq" ON "vehicle" USING btree ("registration");--> statement-breakpoint
CREATE UNIQUE INDEX "ward_name_uq" ON "ward" USING btree ("sub_county_id",lower("name"));--> statement-breakpoint
ALTER TABLE "app_user" ADD CONSTRAINT "app_user_site_id_site_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."site"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app_user" ADD CONSTRAINT "app_user_site_role_ck" CHECK ("app_user"."site_id" is null or "app_user"."role" in ('mrf_supervisor', 'data_clerk'));
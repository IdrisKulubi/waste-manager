CREATE TYPE "public"."disposal_source" AS ENUM('mrf_residual', 'direct_truck', 'other');--> statement-breakpoint
CREATE TYPE "public"."intake_route" AS ENUM('A', 'B');--> statement-breakpoint
CREATE TYPE "public"."intake_source" AS ENUM('truck_trip', 'member_delivery', 'other');--> statement-breakpoint
CREATE TABLE "disposal" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"disposal_date" date NOT NULL,
	"disposal_site_id" uuid NOT NULL,
	"source" "disposal_source" NOT NULL,
	"truck_trip_id" uuid,
	"site_id" uuid NOT NULL,
	"weight_kg" numeric(12, 2) NOT NULL,
	"weight_method" "weight_method" NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_id" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by_id" uuid,
	"is_deleted" boolean DEFAULT false NOT NULL,
	"deleted_reason" text,
	"deleted_at" timestamp with time zone,
	"deleted_by_id" uuid,
	CONSTRAINT "disposal_weight_ck" CHECK ("disposal"."weight_kg" > 0),
	CONSTRAINT "disposal_deleted_ck" CHECK (not "disposal"."is_deleted" or ("disposal"."deleted_reason" is not null and length(trim("disposal"."deleted_reason")) > 0))
);
--> statement-breakpoint
CREATE TABLE "intake_load" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"intake_date" date NOT NULL,
	"intake_time" time NOT NULL,
	"route" "intake_route" NOT NULL,
	"source_type" "intake_source" NOT NULL,
	"truck_trip_id" uuid,
	"origin_site_id" uuid,
	"site_id" uuid NOT NULL,
	"weight_kg" numeric(12, 2) NOT NULL,
	"weight_method" "weight_method" NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_id" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by_id" uuid,
	"is_deleted" boolean DEFAULT false NOT NULL,
	"deleted_reason" text,
	"deleted_at" timestamp with time zone,
	"deleted_by_id" uuid,
	CONSTRAINT "intake_load_trip_source_ck" CHECK ("intake_load"."truck_trip_id" is null or "intake_load"."source_type" = 'truck_trip'),
	CONSTRAINT "intake_load_route_b_ck" CHECK ("intake_load"."route" <> 'B' or "intake_load"."origin_site_id" is not null),
	CONSTRAINT "intake_load_weight_ck" CHECK ("intake_load"."weight_kg" > 0),
	CONSTRAINT "intake_load_deleted_ck" CHECK (not "intake_load"."is_deleted" or ("intake_load"."deleted_reason" is not null and length(trim("intake_load"."deleted_reason")) > 0))
);
--> statement-breakpoint
ALTER TABLE "disposal" ADD CONSTRAINT "disposal_disposal_site_id_site_id_fk" FOREIGN KEY ("disposal_site_id") REFERENCES "public"."site"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disposal" ADD CONSTRAINT "disposal_truck_trip_id_truck_trip_id_fk" FOREIGN KEY ("truck_trip_id") REFERENCES "public"."truck_trip"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disposal" ADD CONSTRAINT "disposal_site_id_site_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."site"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disposal" ADD CONSTRAINT "disposal_created_by_id_app_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disposal" ADD CONSTRAINT "disposal_updated_by_id_app_user_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disposal" ADD CONSTRAINT "disposal_deleted_by_id_app_user_id_fk" FOREIGN KEY ("deleted_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intake_load" ADD CONSTRAINT "intake_load_truck_trip_id_truck_trip_id_fk" FOREIGN KEY ("truck_trip_id") REFERENCES "public"."truck_trip"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intake_load" ADD CONSTRAINT "intake_load_origin_site_id_site_id_fk" FOREIGN KEY ("origin_site_id") REFERENCES "public"."site"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intake_load" ADD CONSTRAINT "intake_load_site_id_site_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."site"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intake_load" ADD CONSTRAINT "intake_load_created_by_id_app_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intake_load" ADD CONSTRAINT "intake_load_updated_by_id_app_user_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intake_load" ADD CONSTRAINT "intake_load_deleted_by_id_app_user_id_fk" FOREIGN KEY ("deleted_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "disposal_site_date_idx" ON "disposal" USING btree ("site_id","disposal_date");--> statement-breakpoint
CREATE INDEX "disposal_dsite_date_idx" ON "disposal" USING btree ("disposal_site_id","disposal_date");--> statement-breakpoint
CREATE INDEX "intake_load_site_date_idx" ON "intake_load" USING btree ("site_id","intake_date");--> statement-breakpoint
CREATE INDEX "intake_load_date_idx" ON "intake_load" USING btree ("intake_date");--> statement-breakpoint
CREATE UNIQUE INDEX "intake_load_trip_uq" ON "intake_load" USING btree ("truck_trip_id") WHERE "intake_load"."truck_trip_id" is not null and not "intake_load"."is_deleted";
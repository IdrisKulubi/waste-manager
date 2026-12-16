CREATE TYPE "public"."load_type" AS ENUM('mixed', 'sorted', 'residual');--> statement-breakpoint
CREATE TYPE "public"."weight_method" AS ENUM('weighed', 'estimated');--> statement-breakpoint
ALTER TYPE "public"."audit_action" ADD VALUE 'restore';--> statement-breakpoint
CREATE TABLE "truck_trip" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_date" date NOT NULL,
	"arrival_time" time NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"driver_name" text,
	"origin_sub_county_id" uuid NOT NULL,
	"origin_ward_id" uuid,
	"load_type" "load_type" NOT NULL,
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
	CONSTRAINT "truck_trip_weight_ck" CHECK ("truck_trip"."weight_kg" > 0),
	CONSTRAINT "truck_trip_deleted_ck" CHECK (not "truck_trip"."is_deleted" or ("truck_trip"."deleted_reason" is not null and length(trim("truck_trip"."deleted_reason")) > 0))
);
--> statement-breakpoint
ALTER TABLE "truck_trip" ADD CONSTRAINT "truck_trip_vehicle_id_vehicle_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicle"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "truck_trip" ADD CONSTRAINT "truck_trip_origin_sub_county_id_sub_county_id_fk" FOREIGN KEY ("origin_sub_county_id") REFERENCES "public"."sub_county"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "truck_trip" ADD CONSTRAINT "truck_trip_origin_ward_id_ward_id_fk" FOREIGN KEY ("origin_ward_id") REFERENCES "public"."ward"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "truck_trip" ADD CONSTRAINT "truck_trip_site_id_site_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."site"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "truck_trip" ADD CONSTRAINT "truck_trip_created_by_id_app_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "truck_trip" ADD CONSTRAINT "truck_trip_updated_by_id_app_user_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "truck_trip" ADD CONSTRAINT "truck_trip_deleted_by_id_app_user_id_fk" FOREIGN KEY ("deleted_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "truck_trip_site_date_idx" ON "truck_trip" USING btree ("site_id","trip_date");--> statement-breakpoint
CREATE INDEX "truck_trip_vehicle_date_idx" ON "truck_trip" USING btree ("vehicle_id","trip_date");--> statement-breakpoint
CREATE INDEX "truck_trip_date_idx" ON "truck_trip" USING btree ("trip_date");
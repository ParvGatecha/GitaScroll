-- Initial GitaScroll PostgreSQL schema (20 tables)
-- Server code accesses tables via @aws-amplifygen3/db-js (amplify_admin role).
-- RLS is enabled on all tables with no anon/authenticated grants so private data stays protected.

CREATE TABLE "ai_conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "ai_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"cited_verses" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "bookmarks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"verse_id" uuid NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "chapters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chapter_number" integer NOT NULL,
	"title_sanskrit" text NOT NULL,
	"title_hindi" text NOT NULL,
	"title_english" text NOT NULL,
	"transliteration" text NOT NULL,
	"summary_english" text NOT NULL,
	"summary_hindi" text NOT NULL,
	"verse_count" integer NOT NULL,
	"theme_artwork" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chapters_chapter_number_unique" UNIQUE("chapter_number")
);

CREATE TABLE "daily_verses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"date" text NOT NULL,
	"verse_id" uuid NOT NULL,
	"reflection_english" text NOT NULL,
	"reflection_hindi" text NOT NULL,
	"application_english" text NOT NULL,
	"application_hindi" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "daily_verses_date_unique" UNIQUE("date")
);

CREATE TABLE "explanations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"verse_id" uuid NOT NULL,
	"language" text NOT NULL,
	"meaning" text NOT NULL,
	"practical_application" text NOT NULL,
	"commentary_source" text NOT NULL,
	"review_status" text DEFAULT 'verified' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "journals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"verse_id" uuid,
	"verse_ref" text,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"mood" text DEFAULT 'Reflective' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "journey_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"journey_id" uuid NOT NULL,
	"completed_days" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"current_day" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "learning_journeys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title_english" text NOT NULL,
	"title_hindi" text NOT NULL,
	"description_english" text NOT NULL,
	"description_hindi" text NOT NULL,
	"duration_days" integer NOT NULL,
	"is_premium" boolean DEFAULT false NOT NULL,
	"steps" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "learning_journeys_slug_unique" UNIQUE("slug")
);

CREATE TABLE "likes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"verse_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "notification_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"reminder_time" text DEFAULT '07:00' NOT NULL,
	"timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"daily_verse_alert" boolean DEFAULT true NOT NULL,
	"journey_alert" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "notification_preferences_user_id_unique" UNIQUE("user_id")
);

CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"firebase_uid" text NOT NULL,
	"email" text NOT NULL,
	"display_name" text DEFAULT 'Seeker' NOT NULL,
	"role" text DEFAULT 'user' NOT NULL,
	"app_language" text DEFAULT 'en' NOT NULL,
	"display_languages" jsonb DEFAULT '["sa","hi","en"]'::jsonb NOT NULL,
	"interests" jsonb DEFAULT '["peace","karma"]'::jsonb NOT NULL,
	"theme" text DEFAULT 'dark' NOT NULL,
	"font_size" integer DEFAULT 18 NOT NULL,
	"daily_goal" integer DEFAULT 5 NOT NULL,
	"streak_days" integer DEFAULT 1 NOT NULL,
	"last_active_date" text,
	"onboarding_completed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_firebase_uid_unique" UNIQUE("firebase_uid")
);

CREATE TABLE "reading_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"verse_id" uuid NOT NULL,
	"mode" text DEFAULT 'discover' NOT NULL,
	"read_date" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "reading_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"chapter_number" integer NOT NULL,
	"verse_number" integer NOT NULL,
	"completed" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"tier" text DEFAULT 'free' NOT NULL,
	"provider" text DEFAULT 'revenuecat' NOT NULL,
	"entitlement_id" text,
	"status" text DEFAULT 'inactive' NOT NULL,
	"expires_at" timestamp,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "subscriptions_user_id_unique" UNIQUE("user_id")
);

CREATE TABLE "topics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name_english" text NOT NULL,
	"name_hindi" text NOT NULL,
	"description" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "topics_slug_unique" UNIQUE("slug")
);

CREATE TABLE "translations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"verse_id" uuid NOT NULL,
	"language" text NOT NULL,
	"translator" text NOT NULL,
	"text" text NOT NULL,
	"license" text DEFAULT 'Public Domain / CC0' NOT NULL,
	"is_default" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "usage_limits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"date" text NOT NULL,
	"ai_questions_used" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "verse_topics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"verse_id" uuid NOT NULL,
	"topic_id" uuid NOT NULL
);

CREATE TABLE "verses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chapter_id" uuid NOT NULL,
	"chapter_number" integer NOT NULL,
	"verse_number" integer NOT NULL,
	"canonical_index" integer NOT NULL,
	"sanskrit" text NOT NULL,
	"transliteration" text NOT NULL,
	"speaker" text DEFAULT 'Sri Krishna' NOT NULL,
	"artwork_key" text DEFAULT 'flute' NOT NULL,
	"review_status" text DEFAULT 'verified' NOT NULL,
	"source_attribution" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "verses_canonical_index_unique" UNIQUE("canonical_index")
);

ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversation_id_ai_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."ai_conversations"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "bookmarks" ADD CONSTRAINT "bookmarks_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "bookmarks" ADD CONSTRAINT "bookmarks_verse_id_verses_id_fk" FOREIGN KEY ("verse_id") REFERENCES "public"."verses"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "daily_verses" ADD CONSTRAINT "daily_verses_verse_id_verses_id_fk" FOREIGN KEY ("verse_id") REFERENCES "public"."verses"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "explanations" ADD CONSTRAINT "explanations_verse_id_verses_id_fk" FOREIGN KEY ("verse_id") REFERENCES "public"."verses"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "journals" ADD CONSTRAINT "journals_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "journals" ADD CONSTRAINT "journals_verse_id_verses_id_fk" FOREIGN KEY ("verse_id") REFERENCES "public"."verses"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "journey_progress" ADD CONSTRAINT "journey_progress_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "journey_progress" ADD CONSTRAINT "journey_progress_journey_id_learning_journeys_id_fk" FOREIGN KEY ("journey_id") REFERENCES "public"."learning_journeys"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "likes" ADD CONSTRAINT "likes_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "likes" ADD CONSTRAINT "likes_verse_id_verses_id_fk" FOREIGN KEY ("verse_id") REFERENCES "public"."verses"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "reading_history" ADD CONSTRAINT "reading_history_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "reading_history" ADD CONSTRAINT "reading_history_verse_id_verses_id_fk" FOREIGN KEY ("verse_id") REFERENCES "public"."verses"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "reading_progress" ADD CONSTRAINT "reading_progress_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "translations" ADD CONSTRAINT "translations_verse_id_verses_id_fk" FOREIGN KEY ("verse_id") REFERENCES "public"."verses"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "usage_limits" ADD CONSTRAINT "usage_limits_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "verse_topics" ADD CONSTRAINT "verse_topics_verse_id_verses_id_fk" FOREIGN KEY ("verse_id") REFERENCES "public"."verses"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "verse_topics" ADD CONSTRAINT "verse_topics_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "verses" ADD CONSTRAINT "verses_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "ai_conversations_user_idx" ON "ai_conversations" USING btree ("user_id");
CREATE INDEX "ai_messages_conv_idx" ON "ai_messages" USING btree ("conversation_id");
CREATE UNIQUE INDEX "bookmarks_user_verse_idx" ON "bookmarks" USING btree ("user_id","verse_id");
CREATE INDEX "explanations_verse_lang_idx" ON "explanations" USING btree ("verse_id","language");
CREATE INDEX "journals_user_idx" ON "journals" USING btree ("user_id");
CREATE UNIQUE INDEX "journey_progress_user_journey_idx" ON "journey_progress" USING btree ("user_id","journey_id");
CREATE UNIQUE INDEX "likes_user_verse_idx" ON "likes" USING btree ("user_id","verse_id");
CREATE INDEX "reading_history_user_date_idx" ON "reading_history" USING btree ("user_id","read_date");
CREATE UNIQUE INDEX "reading_progress_user_cv_idx" ON "reading_progress" USING btree ("user_id","chapter_number","verse_number");
CREATE INDEX "translations_verse_lang_idx" ON "translations" USING btree ("verse_id","language");
CREATE UNIQUE INDEX "usage_limits_user_date_idx" ON "usage_limits" USING btree ("user_id","date");
CREATE UNIQUE INDEX "verse_topics_unique_idx" ON "verse_topics" USING btree ("verse_id","topic_id");
CREATE UNIQUE INDEX "verses_chapter_verse_idx" ON "verses" USING btree ("chapter_number","verse_number");
CREATE INDEX "verses_chapter_idx" ON "verses" USING btree ("chapter_number");

-- Enable Row Level Security on all tables
ALTER TABLE "public"."ai_conversations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."ai_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."bookmarks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."chapters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."daily_verses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."explanations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."journals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."journey_progress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."learning_journeys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."likes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."notification_preferences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."reading_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."reading_progress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."topics" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."translations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."usage_limits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."verse_topics" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."verses" ENABLE ROW LEVEL SECURITY;

CREATE TABLE "schools" (
    "id" UUID PRIMARY KEY,
    "name" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "is_remote" BOOLEAN NOT NULL DEFAULT false,
    "disaster_affected" BOOLEAN NOT NULL DEFAULT false,
    "progress" INTEGER NOT NULL DEFAULT 0 CHECK ("progress" BETWEEN 0 AND 100)
);

CREATE TABLE "users" (
    "id" UUID PRIMARY KEY,
    "email" TEXT NOT NULL UNIQUE,
    "password_hash" TEXT NOT NULL
);

CREATE TABLE "sessions" (
    "token_hash" TEXT PRIMARY KEY,
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "expires_at" TIMESTAMPTZ(6) NOT NULL
);

CREATE TABLE "damage_reports" (
    "id" UUID PRIMARY KEY,
    "school_id" UUID NOT NULL REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "reporter_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "facility" TEXT NOT NULL CHECK ("facility" IN ('Ruang kelas', 'Toilet dan sanitasi', 'Perpustakaan', 'Fasilitas lain')),
    "description" TEXT NOT NULL CHECK (char_length(trim("description")) BETWEEN 20 AND 1500),
    "photo_public_id" TEXT NOT NULL UNIQUE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "schools_region_idx" ON "schools"("region");
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");
CREATE INDEX "damage_reports_school_id_idx" ON "damage_reports"("school_id");
CREATE INDEX "damage_reports_reporter_id_created_at_idx" ON "damage_reports"("reporter_id", "created_at");

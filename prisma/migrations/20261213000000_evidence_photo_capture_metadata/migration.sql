-- Capture metadata for camera-only mobile evidence photos
ALTER TABLE "evidence_files" ADD COLUMN "captured_at" TIMESTAMP(3);
ALTER TABLE "evidence_files" ADD COLUMN "latitude" DOUBLE PRECISION;
ALTER TABLE "evidence_files" ADD COLUMN "longitude" DOUBLE PRECISION;
ALTER TABLE "evidence_files" ADD COLUMN "gps_accuracy" DOUBLE PRECISION;
ALTER TABLE "evidence_files" ADD COLUMN "capture_source" TEXT;
ALTER TABLE "evidence_files" ADD COLUMN "original_size_bytes" INTEGER;

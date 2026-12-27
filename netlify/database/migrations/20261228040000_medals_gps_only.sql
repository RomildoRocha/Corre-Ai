-- Medalhas passam a considerar só competições em que valem apenas corridas com GPS, inclusive as antigas.
ALTER TABLE results ADD COLUMN counts BOOLEAN NOT NULL DEFAULT TRUE;
UPDATE results SET counts = FALSE WHERE contest_id IN (
  SELECT id FROM competitions WHERE NOT gps_only UNION ALL SELECT id FROM group_competitions WHERE NOT gps_only
);
UPDATE competitions SET medals = FALSE WHERE NOT gps_only;
UPDATE group_competitions SET medals = FALSE WHERE NOT gps_only;

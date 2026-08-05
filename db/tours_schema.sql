-- KEDIS Tour System — schema
-- Spotlight-guided onboarding tours + steps, admin-editable via tours.html builder.
-- Run against prod Neon DB:  psql "$DATABASE_URL" -f db/tours_schema.sql
-- (verify prod marker first: SELECT count(*) FROM schools; -> 1608, not the 28-school demo)

CREATE TABLE IF NOT EXISTS tours (
  id          SERIAL PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  page_target TEXT NOT NULL CHECK (page_target IN ('dashboard','school','inspections','field')),
  status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  created_by  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tour_steps (
  id         SERIAL PRIMARY KEY,
  tour_id    INTEGER NOT NULL REFERENCES tours(id) ON DELETE CASCADE,
  step_order INTEGER NOT NULL,
  selector   TEXT NOT NULL,
  title      TEXT NOT NULL DEFAULT '',
  body       TEXT NOT NULL DEFAULT '',
  position   TEXT NOT NULL DEFAULT 'bottom' CHECK (position IN ('top','bottom','left','right','center')),
  padding    INTEGER NOT NULL DEFAULT 8,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tour_id, step_order)
);

CREATE INDEX IF NOT EXISTS tour_steps_tour_idx ON tour_steps (tour_id);
CREATE INDEX IF NOT EXISTS tours_page_target_idx ON tours (page_target);

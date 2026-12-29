-- Clinic Appointments Database Schema (Variant 14)
-- Student: Adiyat Smagul (ID: 251597)

CREATE TABLE IF NOT EXISTS doctors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name varchar(120) NOT NULL,
  specialty varchar(40) NOT NULL,
  experience_years integer NOT NULL,
  room varchar(20) NOT NULL,
  working_days text[] NOT NULL,
  slot_minutes integer NOT NULL,
  total_appointments integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT uq_doctors_room UNIQUE (room),
  CONSTRAINT chk_doctors_name_len CHECK (char_length(trim(full_name)) >= 2),
  CONSTRAINT chk_doctors_specialty CHECK (
    specialty IN (
      'therapist',
      'cardiologist',
      'pediatrician',
      'neurologist',
      'dermatologist',
      'surgeon',
      'dentist'
    )
  ),
  CONSTRAINT chk_doctors_experience CHECK (experience_years >= 0 AND experience_years <= 60),
  CONSTRAINT chk_doctors_room_len CHECK (char_length(trim(room)) >= 1),
  CONSTRAINT chk_doctors_slot_minutes CHECK (slot_minutes >= 10 AND slot_minutes <= 60),
  CONSTRAINT chk_doctors_working_days CHECK (
    cardinality(working_days) >= 1
    AND working_days <@ ARRAY['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']::text[]
  ),
  CONSTRAINT chk_doctors_total_appointments CHECK (total_appointments >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_doctors_room_lower ON doctors (lower(room));
CREATE INDEX IF NOT EXISTS idx_doctors_full_name_lower ON doctors (lower(full_name));
CREATE INDEX IF NOT EXISTS idx_doctors_specialty ON doctors (specialty);

CREATE TABLE IF NOT EXISTS patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name varchar(120) NOT NULL,
  email varchar(160) NOT NULL,
  phone varchar(30) NOT NULL,
  date_of_birth date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT uq_patients_email UNIQUE (email),
  CONSTRAINT chk_patients_name_len CHECK (char_length(trim(full_name)) >= 2),
  CONSTRAINT chk_patients_phone_len CHECK (char_length(trim(phone)) >= 6),
  CONSTRAINT chk_patients_dob CHECK (date_of_birth IS NULL OR date_of_birth <= CURRENT_DATE)
);

CREATE INDEX IF NOT EXISTS idx_patients_full_name_lower ON patients (lower(full_name));

CREATE TABLE IF NOT EXISTS appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
  starts_at timestamptz NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'scheduled',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT uq_appointments_doctor_slot UNIQUE (doctor_id, starts_at),
  CONSTRAINT chk_appointments_status CHECK (status IN ('scheduled', 'completed', 'cancelled'))
);

CREATE INDEX IF NOT EXISTS idx_appointments_doctor_id ON appointments (doctor_id);
CREATE INDEX IF NOT EXISTS idx_appointments_patient_id ON appointments (patient_id);
CREATE INDEX IF NOT EXISTS idx_appointments_starts_at ON appointments (starts_at);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments (status);

-- Bonus: persistent external API response cache (survives restarts)
CREATE TABLE IF NOT EXISTS api_cache (
  key text PRIMARY KEY,
  payload jsonb NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_cache_fetched_at ON api_cache (fetched_at);

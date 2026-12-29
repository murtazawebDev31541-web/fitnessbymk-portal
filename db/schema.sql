-- PostgreSQL Schema for fit_nessbymk (Murtaza Khan Fitness Coaching Portal)

-- 1. Clients / Intake Onboarding
CREATE TABLE IF NOT EXISTS client_intakes (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150),
    phone VARCHAR(50) NOT NULL,
    age INT,
    gender VARCHAR(30),
    fitness_goal VARCHAR(100) NOT NULL,
    current_weight NUMERIC(5,2),
    target_weight NUMERIC(5,2),
    height VARCHAR(50),
    activity_level VARCHAR(50),
    training_mode VARCHAR(50) DEFAULT 'Online Coaching', -- 'Online Coaching', 'Physical Gym Training', 'Diet Plan Only', 'Hybrid'
    experience_level VARCHAR(50) DEFAULT 'Beginner',    -- 'Beginner', 'Intermediate', 'Advanced'
    dietary_preference VARCHAR(100) DEFAULT 'Standard',  -- 'High Protein', 'Vegetarian', 'Vegan', 'Keto', 'Halal'
    injuries_or_medical TEXT,
    preferred_days_per_week INT DEFAULT 4,
    notes TEXT,
    status VARCHAR(50) DEFAULT 'New Lead',              -- 'New Lead', 'Under Review', 'Plan Prepared', 'Active Client', 'Completed'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Training Plans / Assigned Programs
CREATE TABLE IF NOT EXISTS coaching_programs (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    duration_weeks INT NOT NULL,
    category VARCHAR(100) NOT NULL, -- 'Weight Loss', 'Hypertrophy / Muscle', 'Recomp', 'Athletic Conditioning'
    description TEXT,
    includes_nutrition BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Client Check-Ins / Progress Logs
CREATE TABLE IF NOT EXISTS client_checkins (
    id SERIAL PRIMARY KEY,
    client_id INT REFERENCES client_intakes(id) ON DELETE CASCADE,
    week_number INT NOT NULL,
    current_weight NUMERIC(5,2),
    waist_inches NUMERIC(5,2),
    energy_level INT CHECK (energy_level BETWEEN 1 AND 10),
    diet_adherence_percent INT,
    workout_compliance_percent INT,
    coach_feedback TEXT,
    logged_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index for fast lookup by phone, status, and creation date
CREATE INDEX IF NOT EXISTS idx_client_intakes_phone ON client_intakes(phone);
CREATE INDEX IF NOT EXISTS idx_client_intakes_status ON client_intakes(status);
CREATE INDEX IF NOT EXISTS idx_client_intakes_created_at ON client_intakes(created_at DESC);

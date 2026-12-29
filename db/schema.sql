-- PostgreSQL Schema for fit_nessbymk (Murtaza Khan Fitness Coaching Portal)
-- Total Tables: 8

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

-- 2. Training Plans / Coaching Programs Catalog
CREATE TABLE IF NOT EXISTS coaching_programs (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    duration_weeks INT NOT NULL,
    category VARCHAR(100) NOT NULL, -- 'Weight Loss', 'Hypertrophy / Muscle', 'Recomp', 'Nutrition Only', 'Hybrid / Gym'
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

-- 4. Client Program Enrollments
CREATE TABLE IF NOT EXISTS client_enrollments (
    id SERIAL PRIMARY KEY,
    client_id INT NOT NULL REFERENCES client_intakes(id) ON DELETE CASCADE,
    program_id INT NOT NULL REFERENCES coaching_programs(id) ON DELETE RESTRICT,
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date DATE,
    enrollment_status VARCHAR(50) DEFAULT 'Active', -- 'Pending', 'Active', 'Paused', 'Completed', 'Cancelled'
    coach_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Personalized Workout Plans
CREATE TABLE IF NOT EXISTS workout_plans (
    id SERIAL PRIMARY KEY,
    client_id INT NOT NULL REFERENCES client_intakes(id) ON DELETE CASCADE,
    program_id INT REFERENCES coaching_programs(id) ON DELETE SET NULL,
    plan_title VARCHAR(150) NOT NULL,
    split_type VARCHAR(100) NOT NULL, -- 'Push/Pull/Legs', 'Upper/Lower', 'Full Body', 'Bro Split'
    days_per_week INT NOT NULL DEFAULT 4 CHECK (days_per_week BETWEEN 1 AND 7),
    notes TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Workout Exercises (Routine Breakdown)
CREATE TABLE IF NOT EXISTS workout_exercises (
    id SERIAL PRIMARY KEY,
    plan_id INT NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
    day_label VARCHAR(60) NOT NULL, -- 'Day 1 - Push', 'Day 2 - Pull', etc.
    exercise_name VARCHAR(150) NOT NULL,
    sets INT NOT NULL DEFAULT 3,
    reps VARCHAR(40) NOT NULL DEFAULT '8-12',
    rest_seconds INT DEFAULT 90,
    coach_cues TEXT,
    sort_order INT DEFAULT 1
);

-- 7. Personalized Nutrition & Macro Plans
CREATE TABLE IF NOT EXISTS nutrition_plans (
    id SERIAL PRIMARY KEY,
    client_id INT NOT NULL REFERENCES client_intakes(id) ON DELETE CASCADE,
    plan_name VARCHAR(150) NOT NULL,
    daily_calories INT NOT NULL,
    protein_grams INT NOT NULL,
    carbs_grams INT NOT NULL,
    fats_grams INT NOT NULL,
    meal_count INT DEFAULT 4,
    dietary_notes TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Client Coaching Payments & Billing
CREATE TABLE IF NOT EXISTS payment_records (
    id SERIAL PRIMARY KEY,
    client_id INT NOT NULL REFERENCES client_intakes(id) ON DELETE CASCADE,
    enrollment_id INT REFERENCES client_enrollments(id) ON DELETE SET NULL,
    amount_pkr NUMERIC(10,2) NOT NULL,
    payment_method VARCHAR(60) DEFAULT 'Bank Transfer', -- 'Bank Transfer', 'JazzCash', 'Easypaisa', 'Cash'
    payment_status VARCHAR(40) DEFAULT 'Pending', -- 'Pending', 'Paid', 'Refunded'
    reference_code VARCHAR(100),
    paid_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for fast lookup across CRM, plans, check-ins, and billing
CREATE INDEX IF NOT EXISTS idx_client_intakes_phone ON client_intakes(phone);
CREATE INDEX IF NOT EXISTS idx_client_intakes_status ON client_intakes(status);
CREATE INDEX IF NOT EXISTS idx_client_intakes_created_at ON client_intakes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_client_checkins_client_id ON client_checkins(client_id);
CREATE INDEX IF NOT EXISTS idx_client_enrollments_client_id ON client_enrollments(client_id);
CREATE INDEX IF NOT EXISTS idx_workout_plans_client_id ON workout_plans(client_id);
CREATE INDEX IF NOT EXISTS idx_workout_exercises_plan_id ON workout_exercises(plan_id);
CREATE INDEX IF NOT EXISTS idx_nutrition_plans_client_id ON nutrition_plans(client_id);
CREATE INDEX IF NOT EXISTS idx_payment_records_client_id ON payment_records(client_id);

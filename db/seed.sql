-- Idempotent seed data for all 8 tables in fit_nessbymk portal

DO $$
DECLARE
    v_client_id INT;
    v_program_id INT;
    v_enrollment_id INT;
    v_plan_id INT;
BEGIN
    -- 1. Seed coaching_programs if empty
    IF NOT EXISTS (SELECT 1 FROM coaching_programs) THEN
        INSERT INTO coaching_programs (name, duration_weeks, category, description, includes_nutrition)
        VALUES
        ('12-Week Hypertrophy & Muscle Blueprint', 12, 'Hypertrophy / Muscle', 'Targeted progressive overload program designed by IFCA Certified Trainer Murtaza Khan to build dense muscle mass while managing fatigue.', TRUE),
        ('8-Week Fat Shred & Metabolic Recomp', 8, 'Weight Loss', 'High-intensity resistance training combined with personalized caloric deficit diet plans, targeted cardio pacing, and weekly check-ins.', TRUE),
        ('Customized 1-on-1 Personal Diet & Nutrition Plan', 4, 'Nutrition Only', 'Tailored macronutrient breakdown, customized meal timing, grocery guides, and weekly diet adjustments for sustainable fat loss.', TRUE),
        ('VIP Physical / Hybrid In-Gym Coaching (fit_nessbymk)', 12, 'Hybrid / Gym', 'Hands-on form correction, biometric evaluation, progressive strength workouts plus direct WhatsApp support.', TRUE);
    END IF;

    -- 2. Seed client_intakes if empty
    IF NOT EXISTS (SELECT 1 FROM client_intakes) THEN
        INSERT INTO client_intakes (
            full_name, email, phone, age, gender, fitness_goal, current_weight, target_weight, height,
            activity_level, training_mode, experience_level, dietary_preference, injuries_or_medical, notes, status
        )
        VALUES
        ('Hamza Tariq', 'hamza.tariq@gmail.com', '+92 300 1234567', 24, 'Male', 'Lean Muscle Mass & Aesthetics', 68.0, 75.0, '5 ft 10 in', 'Moderate (3x/week)', 'Online Coaching', 'Intermediate', 'High Protein Halal', 'Slight lower back stiffness from desk job', 'Need strict diet plan with budget friendly meal prep options.', 'New Lead'),
        ('Ayesha Malik', 'ayesha.m@yahoo.com', '+92 321 9876543', 28, 'Female', 'Fat Loss & Core Toning', 76.5, 62.0, '5 ft 4 in', 'Sedentary', 'Physical Gym Training', 'Beginner', 'High Protein + Low Carb', 'None', 'Looking for personal attention and motivation to stay consistent.', 'Under Review'),
        ('Zubair Ahmed', 'zubair.ahmed99@outlook.com', '+92 333 4455667', 31, 'Male', 'Body Recomposition & Strength', 84.0, 78.0, '6 ft 0 in', 'Active (4x/week)', 'Hybrid', 'Intermediate', 'Standard Balanced', 'Past rotator cuff strain (fully healed)', 'Want to break plateaus in bench press and squat while leaning down.', 'Active Client');
    END IF;

    -- Pick an existing client and program for relational tables
    SELECT id INTO v_client_id FROM client_intakes ORDER BY id DESC LIMIT 1;
    SELECT id INTO v_program_id FROM coaching_programs ORDER BY id ASC LIMIT 1;

    IF v_client_id IS NOT NULL AND v_program_id IS NOT NULL THEN
        -- 3. Seed client_enrollments if empty
        IF NOT EXISTS (SELECT 1 FROM client_enrollments) THEN
            INSERT INTO client_enrollments (client_id, program_id, enrollment_status, coach_notes)
            VALUES (v_client_id, v_program_id, 'Active', 'Started Phase 1 hypertrophy & recomposition protocol.');
        END IF;
        SELECT id INTO v_enrollment_id FROM client_enrollments ORDER BY id ASC LIMIT 1;

        -- 4. Seed client_checkins if empty
        IF NOT EXISTS (SELECT 1 FROM client_checkins) THEN
            INSERT INTO client_checkins (client_id, week_number, current_weight, waist_inches, energy_level, diet_adherence_percent, workout_compliance_percent, coach_feedback)
            VALUES (v_client_id, 1, 83.2, 34.5, 8, 92, 100, 'Great first week consistency. Keep protein intake steady and prioritize progressive overload on compound lifts.');
        END IF;

        -- 5. Seed workout_plans if empty
        IF NOT EXISTS (SELECT 1 FROM workout_plans) THEN
            INSERT INTO workout_plans (client_id, program_id, plan_title, split_type, days_per_week, notes, is_active)
            VALUES (v_client_id, v_program_id, 'Phase 1 Strength & Recomp Split', 'Upper/Lower', 4, 'Control eccentric tempo (2-3 seconds) on every compound set.', TRUE);
        END IF;
        SELECT id INTO v_plan_id FROM workout_plans ORDER BY id ASC LIMIT 1;

        -- 6. Seed workout_exercises if empty
        IF v_plan_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM workout_exercises) THEN
            INSERT INTO workout_exercises (plan_id, day_label, exercise_name, sets, reps, rest_seconds, coach_cues, sort_order)
            VALUES
            (v_plan_id, 'Day 1 - Upper Body', 'Incline Dumbbell Press', 4, '8-10', 120, 'Tuck elbows 45 degrees and drive through mid-chest.', 1),
            (v_plan_id, 'Day 1 - Upper Body', 'Lat Pulldown (Wide Grip)', 4, '10-12', 90, 'Lead with elbows and pause briefly at upper chest.', 2),
            (v_plan_id, 'Day 2 - Lower Body', 'Barbell Back Squat', 4, '6-8', 150, 'Brace core tightly and control depth below parallel.', 3);
        END IF;

        -- 7. Seed nutrition_plans if empty
        IF NOT EXISTS (SELECT 1 FROM nutrition_plans) THEN
            INSERT INTO nutrition_plans (client_id, plan_name, daily_calories, protein_grams, carbs_grams, fats_grams, meal_count, dietary_notes, is_active)
            VALUES (v_client_id, 'High-Protein Halal Recomp Plan', 2400, 180, 250, 75, 4, '4 balanced Desi/Halal meals focused around chicken breast, eggs, oats, rice, and olive oil.', TRUE);
        END IF;

        -- 8. Seed payment_records if empty
        IF NOT EXISTS (SELECT 1 FROM payment_records) THEN
            INSERT INTO payment_records (client_id, enrollment_id, amount_pkr, payment_method, payment_status, reference_code)
            VALUES (v_client_id, v_enrollment_id, 15000.00, 'Bank Transfer', 'Paid', 'MK-COACH-001');
        END IF;
    END IF;
END $$;

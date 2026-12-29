-- Initial seed data for fit_nessbymk portal

INSERT INTO coaching_programs (name, duration_weeks, category, description, includes_nutrition)
VALUES
('12-Week Hypertrophy & Muscle Blueprint', 12, 'Hypertrophy / Muscle', 'Targeted progressive overload program designed by IFCA Certified Trainer Murtaza Khan to build dense muscle mass while managing fatigue.', TRUE),
('8-Week Fat Shred & Metabolic Recomp', 8, 'Weight Loss', 'High-intensity resistance training combined with personalized caloric deficit diet plans, targeted cardio pacing, and weekly check-ins.', TRUE),
('Customized 1-on-1 Personal Diet & Nutrition Plan', 4, 'Nutrition Only', 'Tailored macronutrient breakdown, customized meal timing, grocery guides, and weekly diet adjustments for sustainable fat loss.', TRUE),
('VIP Physical / Hybrid In-Gym Coaching (Omi Fitness Academy)', 12, 'Hybrid / Gym', 'Hands-on form correction, biometric evaluation, progressive strength workouts at Omi Fitness Academy or physical sessions plus 24/7 WhatsApp support.', TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO client_intakes (
    full_name, email, phone, age, gender, fitness_goal, current_weight, target_weight, height, 
    activity_level, training_mode, experience_level, dietary_preference, injuries_or_medical, notes, status
)
VALUES
('Hamza Tariq', 'hamza.tariq@gmail.com', '+92 300 1234567', 24, 'Male', 'Lean Muscle Mass & Aesthetics', 68.0, 75.0, '5 ft 10 in', 'Moderate (3x/week)', 'Online Coaching', 'Intermediate', 'High Protein Halal', 'Slight lower back stiffness from desk job', 'Need strict diet plan with budget friendly meal prep options.', 'New Lead'),
('Ayesha Malik', 'ayesha.m@yahoo.com', '+92 321 9876543', 28, 'Female', 'Fat Loss & Core Toning', 76.5, 62.0, '5 ft 4 in', 'Sedentary', 'Physical Gym Training', 'Beginner', 'High Protein + Low Carb', 'None', 'Looking for personal attention and motivation to stay consistent.', 'Under Review'),
('Zubair Ahmed', 'zubair.ahmed99@outlook.com', '+92 333 4455667', 31, 'Male', 'Body Recomposition & Strength', 84.0, 78.0, '6 ft 0 in', 'Active (4x/week)', 'Hybrid', 'Intermediate', 'Standard Balanced', 'Past rotator cuff strain (fully healed)', 'Want to break plateaus in bench press and squat while leaning down.', 'Active Client')
ON CONFLICT DO NOTHING;

-- V30__fix_exercise_media.sql
-- Chuyển nguyên nội dung V25__fix_exercise_media.sql của PR #7 (nhánh feat/exercise-media-dish-recipe,
-- commit 80ffc15) sang auto/dev với số phiên bản mới, vì auto/dev đã dùng V25/V26 cho việc khác
-- (V25__users_username_not_unique, V26__free_nutrition_log_6_per_day) — xem QUESTIONS Q07 (D00).
-- Nội dung SQL giữ nguyên từng dòng; chỉ UPDATE theo exercise_name nên chạy lại hay chạy sau khi
-- PR #7 đã chạy cũng không đổi kết quả (idempotent), và không xoá dữ liệu.
--
-- (Tiêu đề gốc ở PR #7: V25__fix_exercise_media.sql)
-- Chuan hoa anh bai tap: thay cac URL hotlink de vo (Pinterest/YouTube thumb/webflow...)
-- bang anh tu free-exercise-db (https://github.com/yuhonas/free-exercise-db).
-- License: The Unlicense (public domain) -> dung thuong mai + re-host hop phap.
-- CDN: jsDelivr (da verify HTTP 200). Cap nhat theo exercise_name nen idempotent & an toan.
-- 97/150 bai co anh sach (da audit tay, loai match sai nghia). ~46 bai free-db thieu se bo sung sau.

UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Ankle_Circles/0.jpg' WHERE exercise_name = 'Ankle Circle';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Band_Pull_Apart/0.jpg' WHERE exercise_name = 'Band Pull Apart';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Squat/0.jpg' WHERE exercise_name = 'Barbell Back Squat';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Bench_Press_-_Medium_Grip/0.jpg' WHERE exercise_name = 'Barbell Bench Press';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Bent_Over_Barbell_Row/0.jpg' WHERE exercise_name = 'Barbell Bent-Over Row';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Curl/0.jpg' WHERE exercise_name = 'Barbell Curl';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Deadlift/0.jpg' WHERE exercise_name = 'Barbell Deadlift';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Hip_Thrust/0.jpg' WHERE exercise_name = 'Barbell Hip Thrust';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Shoulder_Press/0.jpg' WHERE exercise_name = 'Barbell Overhead Press';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Bear_Crawl_Sled_Drags/0.jpg' WHERE exercise_name = 'Bear Crawl';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Bodyweight_Squat/0.jpg' WHERE exercise_name = 'Bodyweight Squat';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Step_Ups/0.jpg' WHERE exercise_name = 'Box Step Tap';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Machine_Bicep_Curl/0.jpg' WHERE exercise_name = 'Cable Bicep Curl';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Cable_Crossover/0.jpg' WHERE exercise_name = 'Cable Chest Fly';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Face_Pull/0.jpg' WHERE exercise_name = 'Cable Face Pull';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/One_Arm_Lat_Pulldown/0.jpg' WHERE exercise_name = 'Cable Lat Pulldown';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Cable_Seated_Lateral_Raise/0.jpg' WHERE exercise_name = 'Cable Lateral Raise';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Pull_Through/0.jpg' WHERE exercise_name = 'Cable Pull-through';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Seated_Cable_Rows/0.jpg' WHERE exercise_name = 'Cable Seated Row';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Triceps_Pushdown/0.jpg' WHERE exercise_name = 'Cable Tricep Pushdown';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Cat_Stretch/0.jpg' WHERE exercise_name = 'Cat Cow Stretch';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Cat_Stretch/0.jpg' WHERE exercise_name = 'Cat-Cow';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Chin-Up/0.jpg' WHERE exercise_name = 'Chin Up';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dead_Bug/0.jpg' WHERE exercise_name = 'Dead Bug';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Decline_Push-Up/0.jpg' WHERE exercise_name = 'Decline Push Up';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Pushups_Close_and_Wide_Hand_Positions/0.jpg' WHERE exercise_name = 'Diamond Push Up';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Bench_Dips/0.jpg' WHERE exercise_name = 'Dip';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Shoulder_Press/0.jpg' WHERE exercise_name = 'Dumbbell Arnold Press';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Bench_Press/0.jpg' WHERE exercise_name = 'Dumbbell Bench Press';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Bicep_Curl/0.jpg' WHERE exercise_name = 'Dumbbell Bicep Curl';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Standing_Dumbbell_Calf_Raise/0.jpg' WHERE exercise_name = 'Dumbbell Calf Raise';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Flyes/0.jpg' WHERE exercise_name = 'Dumbbell Chest Fly';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Clean/0.jpg' WHERE exercise_name = 'Dumbbell Clean and Press';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Stiff-Legged_Dumbbell_Deadlift/0.jpg' WHERE exercise_name = 'Dumbbell Deadlift';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Flyes/0.jpg' WHERE exercise_name = 'Dumbbell Fly';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Raise/0.jpg' WHERE exercise_name = 'Dumbbell Front Raise';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Hip_Thrust/0.jpg' WHERE exercise_name = 'Dumbbell Hip Thrust';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Side_Lateral_Raise/0.jpg' WHERE exercise_name = 'Dumbbell Lateral Raise';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Lunges/0.jpg' WHERE exercise_name = 'Dumbbell Lunge';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Lunges/0.jpg' WHERE exercise_name = 'Dumbbell Lunges';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Pallof_Press/0.jpg' WHERE exercise_name = 'Dumbbell Pallof Press';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Bent-Arm_Dumbbell_Pullover/0.jpg' WHERE exercise_name = 'Dumbbell Pullover';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Alternating_Renegade_Row/0.jpg' WHERE exercise_name = 'Dumbbell Renegade Row';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Romanian_Deadlift/0.jpg' WHERE exercise_name = 'Dumbbell Romanian Deadlift';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Romanian_Deadlift/0.jpg' WHERE exercise_name = 'Dumbbell Romanian Deadlift (Light)';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Bent_Over_Two-Dumbbell_Row/0.jpg' WHERE exercise_name = 'Dumbbell Row';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Russian_Twist/0.jpg' WHERE exercise_name = 'Dumbbell Russian Twist';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Shoulder_Press/0.jpg' WHERE exercise_name = 'Dumbbell Shoulder Press';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Squat/0.jpg' WHERE exercise_name = 'Dumbbell Split Squat';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Step_Ups/0.jpg' WHERE exercise_name = 'Dumbbell Step Up';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Squat/0.jpg' WHERE exercise_name = 'Dumbbell Sumo Squat';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Lying_Dumbbell_Tricep_Extension/0.jpg' WHERE exercise_name = 'Dumbbell Tricep Extension';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Face_Pull/0.jpg' WHERE exercise_name = 'Face Pull (Band)';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Superman/0.jpg' WHERE exercise_name = 'Floor Cobra';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Single_Leg_Glute_Bridge/0.jpg' WHERE exercise_name = 'Glute Bridge';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Glute_Kickback/0.jpg' WHERE exercise_name = 'Glute Kickback (Cable)';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Goblet_Squat/0.jpg' WHERE exercise_name = 'Goblet Squat';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Hip_Thrust/0.jpg' WHERE exercise_name = 'Hip Thrust';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Incline_Bench_Press_-_Medium_Grip/0.jpg' WHERE exercise_name = 'Incline Barbell Bench Press';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Bent_Over_Two-Dumbbell_Row/0.jpg' WHERE exercise_name = 'Incline Dumbbell Row';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Incline_Push-Up/0.jpg' WHERE exercise_name = 'Incline Push Up';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Inverted_Row/0.jpg' WHERE exercise_name = 'Inverted Row';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Freehand_Jump_Squat/0.jpg' WHERE exercise_name = 'Jump Squat';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Close-Grip_Front_Lat_Pulldown/0.jpg' WHERE exercise_name = 'Lat Pulldown';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Leg_Extensions/0.jpg' WHERE exercise_name = 'Leg Extension Machine';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Leg_Press/0.jpg' WHERE exercise_name = 'Leg Press Machine';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Flat_Bench_Lying_Leg_Raise/0.jpg' WHERE exercise_name = 'Leg Raise';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Lying_Leg_Curls/0.jpg' WHERE exercise_name = 'Lying Leg Curl';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Machine_Bicep_Curl/0.jpg' WHERE exercise_name = 'Machine Bicep Curl';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Machine_Bench_Press/0.jpg' WHERE exercise_name = 'Machine Chest Press';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Seated_Cable_Rows/0.jpg' WHERE exercise_name = 'Machine Seated Row';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Machine_Shoulder_Military_Press/0.jpg' WHERE exercise_name = 'Machine Shoulder Press';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Mountain_Climbers/0.jpg' WHERE exercise_name = 'Mountain Climber';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Butterfly/0.jpg' WHERE exercise_name = 'Pec Deck Fly';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Plank/0.jpg' WHERE exercise_name = 'Plank';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Superman/0.jpg' WHERE exercise_name = 'Prone Cobra';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Pullups/0.jpg' WHERE exercise_name = 'Pull Up';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Pushups/0.jpg' WHERE exercise_name = 'Push Up';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Crossover_Reverse_Lunge/0.jpg' WHERE exercise_name = 'Reverse Lunge';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Russian_Twist/0.jpg' WHERE exercise_name = 'Russian Twist';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Seated_Cable_Rows/0.jpg' WHERE exercise_name = 'Seated Cable Row';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Seated_Calf_Raise/0.jpg' WHERE exercise_name = 'Seated Calf Raise';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Seated_Leg_Curl/0.jpg' WHERE exercise_name = 'Seated Leg Curl';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Shoulder_Press_-_With_Bands/0.jpg' WHERE exercise_name = 'Shoulder Press Machine';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Side_Bridge/0.jpg' WHERE exercise_name = 'Side Plank';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Romanian_Deadlift/0.jpg' WHERE exercise_name = 'Single-Leg Romanian Deadlift';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Smith_Machine_Squat/0.jpg' WHERE exercise_name = 'Smith Machine Squat';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Speed_Squats/0.jpg' WHERE exercise_name = 'Speed Squat';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Glute_Kickback/0.jpg' WHERE exercise_name = 'Standing Glute Kickback';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Step_Ups/0.jpg' WHERE exercise_name = 'Step Up';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Superman/0.jpg' WHERE exercise_name = 'Superman';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Superman/0.jpg' WHERE exercise_name = 'Superman Pull';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Seated_Cable_Rows/0.jpg' WHERE exercise_name = 'Table Row';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dip_Machine/0.jpg' WHERE exercise_name = 'Tricep Dip Machine';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Plank/0.jpg' WHERE exercise_name = 'Weighted Plank';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Pushups_Close_and_Wide_Hand_Positions/0.jpg' WHERE exercise_name = 'Wide Push Up';
UPDATE exercises SET image_url = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Worlds_Greatest_Stretch/0.jpg' WHERE exercise_name = 'World''s Greatest Stretch';

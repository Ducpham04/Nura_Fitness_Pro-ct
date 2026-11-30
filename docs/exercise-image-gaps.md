# Bài tập chưa có ảnh (bổ sung sau)

> free-exercise-db (Unlicense) không có ảnh phù hợp cho 41 động tác dưới đây — chủ yếu cardio / bodyweight / mobility / functional.
> Migration `V25__fix_exercise_media.sql` đã gắn ảnh sạch cho 97 bài còn lại.

## Cách bổ sung ảnh (dùng repo riêng truanayangi làm CDN)
1. Chuẩn bị ảnh/GIF cho động tác (tự chụp, mua license, hoặc AI tạo) — khuyến nghị 180–512px, nền sạch, đồng bộ phong cách.
2. Đặt tên file theo slug, push lên repo `truanayangi` (vd thư mục `exercises/`).
3. Dùng URL CDN: `https://cdn.jsdelivr.net/gh/<user>/truanayangi@main/exercises/<ten-file>.jpg`
4. Thêm migration mới `V26__...` với `UPDATE exercises SET image_url='<url>' WHERE exercise_name='<Tên EN>';`

## Danh sách 41 bài cần ảnh
| # | exercise_name (EN) | Gợi ý nhóm |
|---|---|---|
| 1 | Archer Push Up | |
| 2 | Banded Lateral Walk | |
| 3 | Bicycle Crunch | |
| 4 | Bird Dog | |
| 5 | Bulgarian Split Squat | |
| 6 | Burpee | |
| 7 | Calf Raise | |
| 8 | Chest Press Machine | |
| 9 | Doorway Row | |
| 10 | Dumbbell Farmer Carry | |
| 11 | Dumbbell Hammer Curl | |
| 12 | Dumbbell Rear Delt Fly | |
| 13 | Dumbbell Swing | |
| 14 | Dumbbell Thruster | |
| 15 | Dumbbell Tricep Kickback | |
| 16 | Frog Pump | |
| 17 | High Knees | |
| 18 | Hip 90/90 Stretch | |
| 19 | Hip Abduction (Machine) | |
| 20 | Hip Flexor Stretch | |
| 21 | Hollow Hold | |
| 22 | Jumping Jacks | |
| 23 | Knee Push Up | |
| 24 | Lateral Lunge | |
| 25 | Leg Curl Machine | |
| 26 | Low Impact Step Jack | |
| 27 | Overhead Press (Bodyweight) | |
| 28 | Pike Push Up | |
| 29 | Prone Y Raise | |
| 30 | Resistance Band Row | |
| 31 | Reverse Snow Angel | |
| 32 | Shadow Boxing | |
| 33 | Shoulder Tap | |
| 34 | Single Leg Deadlift | |
| 35 | Skater Jump | |
| 36 | Squat to Lateral Step | |
| 37 | Staggered Push Up | |
| 38 | Sumo Squat | |
| 39 | Thoracic Rotation | |
| 40 | Wall Sit | |
| 41 | Wall Slide | |

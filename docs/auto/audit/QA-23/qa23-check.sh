#!/usr/bin/env bash
# QA-23 (phần BE): chạy thật API xem lại/sửa bữa đã ghi với backend local (scripts/auto/run-local.sh).
set -uo pipefail
API=${API:-http://localhost:8080}
export PGPASSWORD=${DB_PASS:-123456}
Q() { psql -h localhost -U postgres -d ${DB_NAME:-viway_auto} -tAc "$1"; }
pass=0; fail=0
ok()  { echo "  ĐẠT  $1"; pass=$((pass+1)); }
bad() { echo "  LỖI  $1"; fail=$((fail+1)); }
check() { if [[ "$2" == "$3" ]]; then ok "$1 ($2)"; else bad "$1: được '$2', cần '$3'"; fi; }
J() { python3 -c "import sys,json;d=json.load(sys.stdin);print($1)"; }

TS=$(date +%s); PW='Matkhau@123'
mk() {
  curl -s -X POST $API/api/auth/register -H 'Content-Type: application/json' -d "{\"fullName\":\"Người Thử $1\",\"email\":\"$1\",\"password\":\"$PW\"}" >/dev/null
  curl -s -X POST $API/api/auth/login -H 'Content-Type: application/json' -d "{\"email\":\"$1\",\"password\":\"$PW\"}" | J 'd.get("token") or d.get("accessToken") or d.get("data",{}).get("token","")'
}
A="qa23a-$TS@viway.test"; B="qa23b-$TS@viway.test"
TA=$(mk "$A"); TB=$(mk "$B")
UA=$(Q "select user_id from users where email='$A'")
[[ -n "$TA" && -n "$TB" ]] || { echo "Không tạo được tài khoản thử"; exit 1; }
HA=(-H "Authorization: Bearer $TA" -H 'Content-Type: application/json')
HB=(-H "Authorization: Bearer $TB" -H 'Content-Type: application/json')
D0=$(date +%F); D2=$(date -d '-2 day' +%F)

echo "1. Ghi 3 bữa (2 hôm nay theo giờ máy chủ, 1 ghi bù 2 ngày trước) + 1 dòng PLAN giả lập tick thực đơn"
ID1=$(curl -s "${HA[@]}" -X POST $API/api/daily-nutrition/manual -d '{"presetCode":"pho_bo","mealType":"breakfast"}' | J 'd["log"]["id"]')
ID2=$(curl -s "${HA[@]}" -X POST $API/api/daily-nutrition/manual -d '{"mealName":"Cơm nhà","calories":650,"protein":30,"mealType":"dinner"}' | J 'd["log"]["id"]')
ID3=$(curl -s "${HA[@]}" -X POST $API/api/daily-nutrition/manual -d "{\"mealName\":\"Bánh mì\",\"calories\":400,\"mealType\":\"lunch\",\"date\":\"$D2\"}" | J 'd["log"]["id"]')
SD=$(Q "select tracking_date from daily_nutrition_logs where dnl_id=$ID1")
Q "insert into daily_nutrition_logs(user_id,tracking_date,meal_name,meal_type,calories,protein,carbs,fat,source,created_at) values ($UA,'$SD','Cháo gà','LUNCH',300,15,40,5,'PLAN',now())" >/dev/null
IDP=$(Q "select dnl_id from daily_nutrition_logs where user_id=$UA and source='PLAN'")
[[ -n "$ID1" && -n "$ID2" && -n "$ID3" && -n "$IDP" ]] && ok "đã ghi 4 dòng" || bad "ghi bữa"

echo "2. GET /entries mặc định (7 ngày)"
R=$(curl -s "${HA[@]}" "$API/api/daily-nutrition/entries")
echo "$R" > "$(dirname "$0")/entries-mau.json"
check "số ngày có ghi" "$(echo "$R" | J 'len(d["days"])')" "2"
check "ngày mới nhất đứng đầu" "$(echo "$R" | J 'd["days"][0]["date"]')" "$SD"
check "thứ tự bữa trong ngày (sáng→trưa→tối)" "$(echo "$R" | J '",".join(e["mealType"] for e in d["days"][0]["entries"])')" "BREAKFAST,LUNCH,DINNER"
K1=$(echo "$R" | J 'd["days"][0]["entries"][0]["calories"]')
check "tổng kcal ngày = cộng mọi nguồn" "$(echo "$R" | J 'int(float(d["days"][0]["totals"]["calories"]))')" "$(python3 -c "print(int(float($K1))+650+300)")"
check "dòng PLAN không sửa/xoá ở đây" "$(echo "$R" | J '[e["editable"] for e in d["days"][0]["entries"] if e["source"]=="PLAN"][0]')" "False"
check "dòng MANUAL sửa/xoá được" "$(echo "$R" | J '[e["deletable"] for e in d["days"][0]["entries"] if e["id"]=='$ID2'][0]')" "True"
check "bữa ghi bù nằm ở ngày $D2" "$(echo "$R" | J '[x["date"] for x in d["days"] if any(e["id"]=='$ID3' for e in x["entries"])][0]')" "$D2"

echo "3. Người khác không thấy bữa của A"
check "B: không có ngày nào" "$(curl -s "${HB[@]}" "$API/api/daily-nutrition/entries" | J 'len(d["days"])')" "0"
check "B: GET header userId=A vẫn chỉ đọc của B" "$(curl -s "${HB[@]}" -H "userId: $UA" "$API/api/daily-nutrition/entries" | J 'len(d["days"])')" "0"

echo "4. Khoảng ngày sai → 400 tiếng Việt"
check "from > to" "$(curl -s -o /dev/null -w '%{http_code}' "${HA[@]}" "$API/api/daily-nutrition/entries?from=$D0&to=$D2")" "400"
check "quá 31 ngày" "$(curl -s -o /dev/null -w '%{http_code}' "${HA[@]}" "$API/api/daily-nutrition/entries?from=2026-01-01&to=2026-03-01")" "400"
check "câu lỗi định dạng" "$(curl -s "${HA[@]}" "$API/api/daily-nutrition/entries?from=03/12/2026" | J 'd.get("message")')" "Ngày bắt đầu không hợp lệ (định dạng yyyy-MM-dd)"
check "chỉ from → 7 ngày" "$(curl -s "${HA[@]}" "$API/api/daily-nutrition/entries?from=$D2" | J 'd["to"]')" "$(date -d "$D2 +6 day" +%F)"

echo "5. PUT /manual/{id}: sửa bữa ghi tay"
USED0=$(Q "select coalesce(nutrition_log_today,0) from users where user_id=$UA")
R=$(curl -s "${HA[@]}" -X PUT $API/api/daily-nutrition/manual/$ID2 -d '{"mealName":"Cơm nhà (sửa)","calories":"700","protein":"35,5","mealType":"dinner"}')
check "sửa thành công" "$(echo "$R" | J 'd["log"]["mealName"]+"|"+str(d["log"]["calories"])+"|"+str(d["log"]["protein"])')" "Cơm nhà (sửa)|700|35.5"
check "giữ ngày cũ khi không gửi date" "$(Q "select tracking_date from daily_nutrition_logs where dnl_id=$ID2")" "$SD"
R=$(curl -s "${HA[@]}" -X PUT $API/api/daily-nutrition/manual/$ID1 -d '{"presetCode":"pho_bo","servings":2,"mealType":"breakfast"}')
check "món có sẵn × 2 tính lại kcal" "$(echo "$R" | J 'str(d["log"]["calories"])')" "$(python3 -c "print(int(float($K1))*2)")"
check "sửa sang ngày ghi bù 3 ngày trước" "$(curl -s "${HA[@]}" -X PUT $API/api/daily-nutrition/manual/$ID3 -d "{\"mealName\":\"Bánh mì\",\"calories\":420,\"mealType\":\"lunch\",\"date\":\"$(date -d '-3 day' +%F)\"}" | J 'd["log"]["date"]')" "$(date -d '-3 day' +%F)"
USED1=$(Q "select coalesce(nutrition_log_today,0) from users where user_id=$UA")
check "sửa không tính thêm lượt ghi" "$USED1" "$USED0"

echo "6. PUT sai → không đổi gì"
check "kcal 99999 → 400" "$(curl -s -o /dev/null -w '%{http_code}' "${HA[@]}" -X PUT $API/api/daily-nutrition/manual/$ID2 -d '{"mealName":"x","calories":99999}')" "400"
check "ngày quá 7 ngày → 400" "$(curl -s -o /dev/null -w '%{http_code}' "${HA[@]}" -X PUT $API/api/daily-nutrition/manual/$ID2 -d '{"mealName":"x","calories":100,"date":"2026-01-01"}')" "400"
check "dòng vẫn như cũ" "$(Q "select meal_name||'|'||calories from daily_nutrition_logs where dnl_id=$ID2")" "Cơm nhà (sửa)|700.00"
check "sửa dòng PLAN → 400" "$(curl -s -o /dev/null -w '%{http_code}' "${HA[@]}" -X PUT $API/api/daily-nutrition/manual/$IDP -d '{"mealName":"x","calories":100}')" "400"
check "B sửa bữa của A → 404" "$(curl -s -o /dev/null -w '%{http_code}' "${HB[@]}" -X PUT $API/api/daily-nutrition/manual/$ID2 -d '{"mealName":"x","calories":100}')" "404"
check "không đăng nhập → 401/403" "$(curl -s -o /dev/null -w '%{http_code}' "$API/api/daily-nutrition/entries" | grep -cE '401|403')" "1"

echo "7. Xoá rồi tải lại danh sách"
check "xoá bữa ghi tay" "$(curl -s -o /dev/null -w '%{http_code}' "${HA[@]}" -X DELETE $API/api/daily-nutrition/manual/$ID2)" "200"
check "danh sách không còn bữa đã xoá" "$(curl -s "${HA[@]}" "$API/api/daily-nutrition/entries" | J "sum(1 for x in d['days'] for e in x['entries'] if e['id']==$ID2)")" "0"

echo; echo "Tổng: $pass đạt, $fail lỗi"; [[ $fail -eq 0 ]]

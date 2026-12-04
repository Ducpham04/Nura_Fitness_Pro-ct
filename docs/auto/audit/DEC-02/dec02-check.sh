#!/usr/bin/env bash
# DEC-02: chạy thật xoá vĩnh viễn tài khoản với backend local (scripts/auto/run-local.sh).
# Tạo 2 tài khoản có dữ liệu, xoá 1 tài khoản, kiểm tra: mọi bảng user_id về 0, thanh toán còn + ẩn danh,
# tài khoản kia không mất gì, đăng nhập/token cũ không dùng được.
set -uo pipefail
API=${API:-http://localhost:8080}
export PGPASSWORD=${DB_PASS:-123456}
Q() { psql -h localhost -U postgres -d ${DB_NAME:-viway_auto} -tAc "$1"; }
pass=0; fail=0
ok()  { echo "  ĐẠT  $1"; pass=$((pass+1)); }
bad() { echo "  LỖI  $1"; fail=$((fail+1)); }
check() { if [[ "$2" == "$3" ]]; then ok "$1 ($2)"; else bad "$1: được '$2', cần '$3'"; fi; }

TS=$(date +%s); PW='Matkhau@123'
mk() { # email -> token
  curl -s -X POST $API/api/auth/register -H 'Content-Type: application/json' -d "{\"fullName\":\"Người Thử $1\",\"email\":\"$1\",\"password\":\"$PW\"}" >/dev/null
  curl -s -X POST $API/api/auth/login -H 'Content-Type: application/json' -d "{\"email\":\"$1\",\"password\":\"$PW\"}" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(d.get("token") or d.get("accessToken") or d.get("data",{}).get("token",""))'
}
fill() { # token uid
  local H=(-H "Authorization: Bearer $1" -H 'Content-Type: application/json')
  curl -s "${H[@]}" -X POST $API/api/user/profile/body -d '{"age":30,"gender":"male","heightCm":170,"weightKg":70,"activityLevel":"moderate","goal":"Weight Loss"}' >/dev/null
  curl -s "${H[@]}" -X POST $API/api/user/health-profile -d '{"goalWeightKg":65,"dailyActivityLevel":"light","primaryGoal":"Weight Loss"}' >/dev/null
  curl -s "${H[@]}" -X POST $API/api/daily-nutrition/manual -d '{"presetCode":"pho_bo","servings":1,"mealType":"lunch"}' >/dev/null
  curl -s "${H[@]}" -X POST $API/api/daily-nutrition/manual -d '{"mealName":"Cơm nhà","calories":650,"mealType":"dinner"}' >/dev/null
  curl -s "${H[@]}" -X POST $API/api/user/body-metric -d '{"weightKg":69.5}' >/dev/null
  curl -s "${H[@]}" -X POST $API/api/user/feedback -d '{"rating":5,"message":"Thử góp ý","page":"home"}' >/dev/null
  Q "insert into payment_requests(user_id,package_code,package_name,price_vnd,status,note,processed_note) values ($2,'PLUS','Gói PLUS',99000,'APPROVED','CK từ Nguyễn Văn A 0901234567','Đã gọi chị B 0909')" >/dev/null
  Q "insert into transactions(user_id,type,amount,status,description,created_at) values ($2,'ai_package',99000,'COMPLETED','Gói AI PLUS',now())" >/dev/null
  Q "insert into ai_token_log(user_id,call_type,total_tokens) values ($2,'chat',1234)" >/dev/null
  # Kế hoạch tập riêng (như AIGatewayServiceImpl tạo) + 1 chi tiết
  Q "insert into training_plans(title,created_at,is_deleted) values ('AI Neural Protocol - User $2',now(),false)" >/dev/null
  Q "insert into training_plan_details(day_number,tp_id) select 1, tp_id from training_plans where title='AI Neural Protocol - User $2'" >/dev/null
  Q "insert into notifications(user_id,title,message,is_read,created_at) values ($2,'Chào','Xin chào',false,now())" >/dev/null 2>&1 || true
}

A="xoa-$TS@viway.test"; B="giu-$TS@viway.test"
TA=$(mk "$A"); TB=$(mk "$B")
UA=$(Q "select user_id from users where email='$A'"); UB=$(Q "select user_id from users where email='$B'")
[[ -n "$TA" && -n "$UA" && -n "$UB" ]] || { echo "Không tạo được tài khoản thử"; exit 1; }
# B được A giới thiệu → sau khi xoá A phải bỏ liên kết
Q "update users set referred_by_id=$UA where user_id=$UB" >/dev/null
fill "$TA" "$UA"; fill "$TB" "$UB"

TABLES=$(Q "select table_name from information_schema.columns where table_schema='public' and column_name='user_id' and table_name not in ('users','payment_requests','transactions','ai_token_log') order by 1")
count_user() { local s=0 n; for t in $TABLES; do n=$(Q "select count(*) from $t where user_id=$1"); s=$((s+n)); done; echo $s; }
BEFORE_A=$(count_user $UA); BEFORE_B=$(count_user $UB)
echo "Trước khi xoá: A có $BEFORE_A dòng dữ liệu cá nhân, B có $BEFORE_B dòng"
[[ $BEFORE_A -ge 5 ]] && ok "A có dữ liệu thật trước khi xoá" || bad "A chưa có đủ dữ liệu ($BEFORE_A)"

HA=(-H "Authorization: Bearer $TA" -H 'Content-Type: application/json')
code=$(curl -s -o /tmp/dec02.out -w '%{http_code}' "${HA[@]}" -X POST $API/api/user/account/erase -d '{"confirmation":"xoá đi"}')
check "Xác nhận sai → 400" "$code" "400"
check "Xác nhận sai không xoá gì" "$(count_user $UA)" "$BEFORE_A"
code=$(curl -s -o /tmp/dec02.out -w '%{http_code}' "${HA[@]}" -X POST $API/api/user/account/erase -d '{}')
check "Thiếu xác nhận → 400" "$code" "400"
code=$(curl -s -o /tmp/dec02.out -w '%{http_code}' "${HA[@]}" -X POST $API/api/user/account/erase -d '{"confirmation":"XOÁ"}')
check "Xoá vĩnh viễn → 200" "$code" "200"
echo "  phản hồi: $(cat /tmp/dec02.out)"

check "Mọi bảng dữ liệu cá nhân của A về 0" "$(count_user $UA)" "0"
for t in $TABLES; do n=$(Q "select count(*) from $t where user_id=$UA"); [[ $n == 0 ]] || bad "$t còn $n dòng"; done
check "Thanh toán của A còn (payment_requests)" "$(Q "select count(*) from payment_requests where user_id=$UA")" "1"
check "Ghi chú thanh toán đã xoá" "$(Q "select coalesce(note,'NULL') from payment_requests where user_id=$UA")" "NULL"
check "Ghi chú admin gõ tay đã xoá" "$(Q "select coalesce(processed_note,'NULL') from payment_requests where user_id=$UA")" "NULL"
check "Kế hoạch tập riêng của A đã xoá" "$(Q "select count(*) from training_plans where title='AI Neural Protocol - User $UA'")" "0"
check "Kế hoạch tập riêng của B còn" "$(Q "select count(*) from training_plans where title='AI Neural Protocol - User $UB'")" "1"
check "Giao dịch của A còn (transactions)" "$(Q "select count(*) from transactions where user_id=$UA")" "1"
check "Token AI giữ số, bỏ user" "$(Q "select count(*) from ai_token_log where user_id=$UA")" "0"
check "Email ẩn danh" "$(Q "select email from users where user_id=$UA")" "deleted-$UA@deleted.viway.invalid"
check "Tên ẩn danh" "$(Q "select full_name||'|'||username from users where user_id=$UA")" "Tài khoản đã xoá|deleted-$UA"
check "Không còn email/tên thật ở đâu trong users" "$(Q "select count(*) from users where email='$A' or full_name like '%$A%'")" "0"
check "Mã giới thiệu cũ không còn, ảnh đã xoá" "$(Q "select (referral_code like 'DEL%' and length(referral_code)=12)::text||coalesce(link_image,'NULL') from users where user_id=$UA")" "trueNULL"
check "B bỏ liên kết 'giới thiệu bởi' A" "$(Q "select coalesce(referred_by_id::text,'NULL') from users where user_id=$UB")" "NULL"
check "B không mất dòng nào" "$(count_user $UB)" "$BEFORE_B"
check "Thanh toán của B nguyên vẹn" "$(Q "select note from payment_requests where user_id=$UB")" "CK từ Nguyễn Văn A 0901234567"

code=$(curl -s -o /dev/null -w '%{http_code}' -X POST $API/api/auth/login -H 'Content-Type: application/json' -d "{\"email\":\"$A\",\"password\":\"$PW\"}")
[[ $code != 200 ]] && ok "Đăng nhập lại bằng email cũ bị từ chối ($code)" || bad "Vẫn đăng nhập được"
code=$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $TA" $API/api/user/profile/body)
[[ $code == 401 || $code == 403 ]] && ok "Token cũ không dùng được ($code)" || bad "Token cũ vẫn dùng được ($code)"
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST $API/api/auth/register -H 'Content-Type: application/json' -d "{\"fullName\":\"Đăng ký lại\",\"email\":\"$A\",\"password\":\"$PW\"}")
[[ $code == 200 || $code == 201 ]] && ok "Đăng ký lại được bằng email cũ ($code)" || bad "Không đăng ký lại được ($code)"

TADM=$(curl -s -X POST $API/api/auth/login -H 'Content-Type: application/json' -d "{\"email\":\"admin@viway.test\",\"password\":\"$(grep AUTO_ADMIN_PASSWORD ${ENV_AUTO:-.env.auto} | cut -d= -f2)\"}" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(d.get("token") or d.get("accessToken") or "")')
code=$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $TADM" -H 'Content-Type: application/json' -X POST $API/api/user/account/erase -d '{"confirmation":"XOÁ"}')
check "Admin không tự xoá được → 400" "$code" "400"
echo "Kết quả: $pass đạt, $fail lỗi"
[[ $fail == 0 ]]

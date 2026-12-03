package com.example.fitchallenge;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

@Slf4j
@SpringBootApplication
@EnableConfigurationProperties
@EnableScheduling
@EnableAsync
public class FitChallengeApplication {

    public static void main(String[] args) {
        // Người dùng ở Việt Nam: mọi logic "hôm nay" (ngày tập trong log, chuỗi duy trì, bữa hôm nay,
        // quota theo ngày) dùng LocalDate.now(). Container chạy UTC nên từ 0h–7h sáng giờ VN mọi thứ
        // bị tính sang NGÀY HÔM TRƯỚC. Đặt múi giờ mặc định của JVM (đổi được qua APP_TIMEZONE).
        // Cột thời điểm là timestamptz (ZonedDateTime/OffsetDateTime) nên dữ liệu cũ không lệch.
        java.util.TimeZone.setDefault(java.util.TimeZone.getTimeZone(
                System.getenv().getOrDefault("APP_TIMEZONE", "Asia/Ho_Chi_Minh")));
        Runtime.getRuntime().addShutdownHook(new Thread(() ->
            log.info("FitChallenge application shutting down...")));

        SpringApplication app = new SpringApplication(FitChallengeApplication.class);
        app.setRegisterShutdownHook(true);
        app.run(args);
        log.info("FitChallenge application started successfully");
    }
}

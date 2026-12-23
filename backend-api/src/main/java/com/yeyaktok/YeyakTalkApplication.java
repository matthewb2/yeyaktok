package com.yeyaktalk;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class YeyakTalkApplication {
    public static void main(String[] args) {
        SpringApplication.run(YeyakTalkApplication.class, args);
    }
}

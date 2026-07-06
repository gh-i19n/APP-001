package org.i19n.eventorch;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class EventorchApplication {

    public static void main(String[] args) {
        SpringApplication.run(EventorchApplication.class, args);
    }
}

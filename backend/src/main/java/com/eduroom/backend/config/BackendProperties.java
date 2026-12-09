package com.eduroom.backend.config;

import java.util.ArrayList;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Cấu hình tùy biến của EduRoom, khai báo trong application.yml (tiền tố "eduroom"). */
@ConfigurationProperties(prefix = "eduroom")
public class BackendProperties {

    private Jwt jwt = new Jwt();
    private Cors cors = new Cors();
    private Seed seed = new Seed();

    public Jwt getJwt() {
        return jwt;
    }

    public void setJwt(Jwt jwt) {
        this.jwt = jwt;
    }

    public Cors getCors() {
        return cors;
    }

    public void setCors(Cors cors) {
        this.cors = cors;
    }

    public Seed getSeed() {
        return seed;
    }

    public void setSeed(Seed seed) {
        this.seed = seed;
    }

    public static class Jwt {
        private String secret;
        private long accessMinutes = 120;
        private long refreshDays = 7;

        public String getSecret() {
            return secret;
        }

        public void setSecret(String secret) {
            this.secret = secret;
        }

        public long getAccessMinutes() {
            return accessMinutes;
        }

        public void setAccessMinutes(long accessMinutes) {
            this.accessMinutes = accessMinutes;
        }

        public long getRefreshDays() {
            return refreshDays;
        }

        public void setRefreshDays(long refreshDays) {
            this.refreshDays = refreshDays;
        }
    }

    public static class Cors {
        private List<String> allowedOrigins = new ArrayList<>();

        public List<String> getAllowedOrigins() {
            return allowedOrigins;
        }

        public void setAllowedOrigins(List<String> allowedOrigins) {
            this.allowedOrigins = allowedOrigins;
        }
    }

    public static class Seed {
        private boolean enabled = true;

        public boolean isEnabled() {
            return enabled;
        }

        public void setEnabled(boolean enabled) {
            this.enabled = enabled;
        }
    }
}

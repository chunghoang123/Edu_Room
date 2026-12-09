package com.eduroom.backend.security;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.config.BackendProperties;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * JWT HS256 tối giản (chỉ dùng JDK crypto) cho MVP: tự ký và tự xác thực token.
 * Khi lên production nên thay bằng thư viện JWT chuẩn (ví dụ Nimbus JOSE) và
 * xoay khóa định kỳ; giao diện (header.payload.signature) giữ nguyên.
 */
@Service
public class JwtService {

    private static final Pattern SUB_PATTERN = Pattern.compile("\"sub\":\"(\\d+)\"");
    private static final Pattern EMAIL_PATTERN = Pattern.compile("\"email\":\"([^\"]*)\"");
    private static final Pattern ROLES_PATTERN = Pattern.compile("\"roles\":\\[([^]]*)]");
    private static final Pattern EXP_PATTERN = Pattern.compile("\"exp\":(\\d+)");

    private final byte[] secret;
    private final long accessMinutes;

    public JwtService(BackendProperties properties) {
        String value = properties.getJwt().getSecret();
        if (value == null || value.length() < 32) {
            throw new IllegalStateException(
                    "EDUROOM_JWT_SECRET phải có ít nhất 32 ký tự (đặt qua biến môi trường khi triển khai).");
        }
        this.secret = value.getBytes(StandardCharsets.UTF_8);
        this.accessMinutes = properties.getJwt().getAccessMinutes();
    }

    public record Claims(long userId, String email, List<String> roles, LocalDateTime expiresAt) {
    }

    public String generateAccessToken(long userId, String email, List<String> roles) {
        long iat = Instant.now().getEpochSecond();
        long exp = iat + accessMinutes * 60;
        String header = base64Url("{\"alg\":\"HS256\",\"typ\":\"JWT\"}");
        String rolesJson = roles.stream()
                .map(r -> "\"" + escape(r) + "\"")
                .collect(Collectors.joining(","));
        String payload = "{\"sub\":\"" + userId + "\",\"email\":\"" + escape(email)
                + "\",\"roles\":[" + rolesJson + "],\"iat\":" + iat + ",\"exp\":" + exp + "}";
        String signingInput = header + "." + base64Url(payload);
        return signingInput + "." + sign(signingInput);
    }

    public Claims parse(String token) {
        String[] parts = token == null ? new String[0] : token.split("\\.", -1);
        if (parts.length != 3) {
            throw invalid();
        }
        String signingInput = parts[0] + "." + parts[1];
        String expectedSignature = sign(signingInput);
        if (!MessageDigest.isEqual(expectedSignature.getBytes(StandardCharsets.UTF_8),
                parts[2].getBytes(StandardCharsets.UTF_8))) {
            throw invalid();
        }
        String payloadJson;
        try {
            payloadJson = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            throw invalid();
        }
        long userId = parseLong(payloadJson, SUB_PATTERN);
        long exp = parseLong(payloadJson, EXP_PATTERN);
        String email = find(payloadJson, EMAIL_PATTERN, "");
        List<String> roles = parseRoles(payloadJson);
        LocalDateTime expiresAt = LocalDateTime.ofInstant(Instant.ofEpochSecond(exp), ZoneId.systemDefault());
        if (exp < Instant.now().getEpochSecond()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "TOKEN_EXPIRED", "Token đã hết hạn");
        }
        return new Claims(userId, email, roles, expiresAt);
    }

    private ApiException invalid() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_TOKEN", "Token không hợp lệ");
    }

    private String sign(String signingInput) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            byte[] signature = mac.doFinal(signingInput.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(signature);
        } catch (Exception e) {
            throw new IllegalStateException("Không ký được JWT", e);
        }
    }

    private static String base64Url(String value) {
        return Base64.getUrlEncoder().withoutPadding()
                .encodeToString(value.getBytes(StandardCharsets.UTF_8));
    }

    private static String escape(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private static String find(String json, Pattern pattern, String fallback) {
        Matcher m = pattern.matcher(json);
        return m.find() ? m.group(1) : fallback;
    }

    private static long parseLong(String json, Pattern pattern) {
        Matcher m = pattern.matcher(json);
        if (!m.find()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_TOKEN", "Token không hợp lệ");
        }
        return Long.parseLong(m.group(1));
    }

    private static List<String> parseRoles(String json) {
        Matcher m = ROLES_PATTERN.matcher(json);
        if (!m.find() || m.group(1).isBlank()) {
            return List.of();
        }
        return Arrays.stream(m.group(1).split(","))
                .map(s -> s.trim().replace("\"", ""))
                .filter(s -> !s.isEmpty())
                .toList();
    }
}

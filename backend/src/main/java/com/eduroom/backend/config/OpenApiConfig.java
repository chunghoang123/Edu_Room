package com.eduroom.backend.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Tài liệu OpenAPI (FR-INT-01): giao diện Swagger UI tại /swagger-ui.html. */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI eduroomOpenAPI() {
        String schemeName = "bearerAuth";
        return new OpenAPI()
                .info(new Info()
                        .title("EduRoom API")
                        .version("1.0.0")
                        .description("REST API cho hệ thống quản lý lớp học EduRoom: xác thực JWT, "
                                + "lớp học, buổi học, bài tập, kho tài liệu, tin nhắn, khảo sát. "
                                + "Đăng nhập tại POST /api/auth/login rồi bấm Authorize để gửi token."))
                .addSecurityItem(new SecurityRequirement().addList(schemeName))
                .components(new Components().addSecuritySchemes(schemeName,
                        new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")));
    }
}

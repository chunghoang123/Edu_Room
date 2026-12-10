package com.eduroom.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.eduroom.backend.config.BackendProperties;
import com.eduroom.backend.repository.PasswordResetTokenRepository;
import com.eduroom.backend.repository.RefreshTokenRepository;
import com.eduroom.backend.repository.UserRepository;
import com.eduroom.backend.security.JwtService;
import com.eduroom.backend.service.AuditService;
import com.eduroom.backend.service.AuthService;
import com.eduroom.backend.service.OrganizationService;
import java.time.LocalDate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Kiểm thử các bản vá bảo mật, báo cáo điểm danh học sinh, cô lập trùng phòng theo tổ chức,
 * quyền trợ giảng điểm danh và các endpoint MVP bổ sung (đóng poll, xóa todo, ghi danh bằng email).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SecurityAndReportFlowTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private PasswordResetTokenRepository resetTokenRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private BackendProperties properties;

    @Autowired
    private AuditService auditService;

    @Autowired
    private OrganizationService organizationService;

    @Test
    void securityFixes_orgAdminNoGlobalEscalation_403OnAuditLogs_parentRestricted_prodHidesResetToken()
            throws Exception {
        // 1. Giáo viên đăng ký có tổ chức riêng (org ADMIN, global TEACHER)
        MvcResult regTeacher = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"sec.teacher@eduroom.vn","password":"Teacher123!",
                                 "fullName":"Giáo Viên Bảo Mật","role":"TEACHER"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String teacherToken = extractFirst(regTeacher.getResponse().getContentAsString(),
                "\"accessToken\":\"([^\"]+)\"");
        String orgId = extractFirst(regTeacher.getResponse().getContentAsString(),
                "\"organizations\":\\[\\{\"id\":(\\d+)");

        // Mời người dùng mới với vai trò ADMIN trong tổ chức: KHÔNG được cấp global ADMIN
        MvcResult invitedAdmin = mockMvc.perform(post("/api/organizations/" + orgId + "/members")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"sec.orgadmin@eduroom.vn","fullName":"Quản Trị Tổ Chức","role":"ADMIN"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.member.role").value("ADMIN"))
                .andReturn();
        String tempPassword = extractFirst(invitedAdmin.getResponse().getContentAsString(),
                "\"temporaryPassword\":\"([^\"]+)\"");

        MvcResult orgAdminLogin = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sec.orgadmin@eduroom.vn\",\"password\":\"" + tempPassword + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("TEACHER"))
                .andReturn();
        String orgAdminToken = extractFirst(orgAdminLogin.getResponse().getContentAsString(),
                "\"accessToken\":\"([^\"]+)\"");

        // 2. GlobalExceptionHandler trả 403 FORBIDDEN (không phải 500) khi bị @PreAuthorize từ chối
        mockMvc.perform(get("/api/audit-logs")
                        .header("Authorization", "Bearer " + orgAdminToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        // 3. Phụ huynh không thấy toàn bộ danh sách lớp của tổ chức
        String parentToken = login("parent.minh@eduroom.vn", "Parent123!");
        mockMvc.perform(get("/api/classes")
                        .header("Authorization", "Bearer " + parentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        // 4. AuthService.requestPasswordReset ẩn resetToken trong profile prod
        MockEnvironment prodEnv = new MockEnvironment().withProperty("spring.profiles.active", "prod");
        prodEnv.setActiveProfiles("prod");
        AuthService prodAuthService = new AuthService(userRepository, refreshTokenRepository, resetTokenRepository,
                passwordEncoder, jwtService, properties, auditService, organizationService, prodEnv);
        AuthService.PasswordResetResponse prodResp = prodAuthService.requestPasswordReset("sec.teacher@eduroom.vn");
        assertThat(prodResp.resetToken()).isNull();
    }

    @Test
    void reportAccuracy_orgScopedRooms_assistantAttendance_pollClose_todoDelete_enrollByEmail()
            throws Exception {
        // Tạo 2 giáo viên thuộc 2 tổ chức độc lập
        MvcResult regT1 = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"rep.teacher1@eduroom.vn","password":"Teacher123!",
                                 "fullName":"GV Báo Cáo 1","role":"TEACHER"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String t1Token = extractFirst(regT1.getResponse().getContentAsString(), "\"accessToken\":\"([^\"]+)\"");
        String org1Id = extractFirst(regT1.getResponse().getContentAsString(), "\"organizations\":\\[\\{\"id\":(\\d+)");

        MvcResult regT2 = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"rep.teacher2@eduroom.vn","password":"Teacher123!",
                                 "fullName":"GV Báo Cáo 2","role":"TEACHER"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String t2Token = extractFirst(regT2.getResponse().getContentAsString(), "\"accessToken\":\"([^\"]+)\"");
        String org2Id = extractFirst(regT2.getResponse().getContentAsString(), "\"organizations\":\\[\\{\"id\":(\\d+)");

        // Tạo lớp ở mỗi tổ chức
        String class1Id = createClass(t1Token, org1Id, "Lớp Báo Cáo 1");
        String class2Id = createClass(t2Token, org2Id, "Lớp Báo Cáo 2");

        // Hai tổ chức khác nhau dùng cùng tên phòng ở cùng khung giờ -> hợp lệ
        String day = LocalDate.of(2032, 5, 10).toString();
        MvcResult s1 = mockMvc.perform(post("/api/sessions")
                        .header("Authorization", "Bearer " + t1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + class1Id + ",\"title\":\"Buổi 1\","
                                + "\"startsAt\":\"" + day + "T09:00:00\",\"endsAt\":\"" + day + "T10:00:00\","
                                + "\"room\":\"Phòng 501\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String session1Id = extractFirst(s1.getResponse().getContentAsString(), "\"id\":(\\d+)");

        mockMvc.perform(post("/api/sessions")
                        .header("Authorization", "Bearer " + t2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + class2Id + ",\"title\":\"Buổi Org 2\","
                                + "\"startsAt\":\"" + day + "T09:00:00\",\"endsAt\":\"" + day + "T10:00:00\","
                                + "\"room\":\"Phòng 501\"}"))
                .andExpect(status().isCreated());

        // Đăng ký học sinh, thêm vào org1, ghi danh bằng studentEmail
        MvcResult regStudent = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"rep.student@eduroom.vn","password":"Student123!",
                                 "fullName":"Học Sinh Báo Cáo","role":"STUDENT","dateOfBirth":"2009-03-03"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String studentId = extractFirst(regStudent.getResponse().getContentAsString(), "\"id\":(\\d+)");
        String studentToken = extractFirst(regStudent.getResponse().getContentAsString(), "\"accessToken\":\"([^\"]+)\"");

        mockMvc.perform(post("/api/organizations/" + org1Id + "/members")
                        .header("Authorization", "Bearer " + t1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"rep.student@eduroom.vn\",\"fullName\":\"Học Sinh Báo Cáo\",\"role\":\"STUDENT\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/classes/" + class1Id + "/enrollments")
                        .header("Authorization", "Bearer " + t1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentEmail\":\"rep.student@eduroom.vn\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("rep.student@eduroom.vn"));

        // Mời trợ giảng vào org1 và kích hoạt ACTIVE -> trợ giảng được phép đánh dấu điểm danh
        MvcResult invitedAsst = mockMvc.perform(post("/api/organizations/" + org1Id + "/members")
                        .header("Authorization", "Bearer " + t1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"rep.assistant@eduroom.vn\",\"fullName\":\"Trợ Giảng\",\"role\":\"ASSISTANT\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String asstId = extractFirst(invitedAsst.getResponse().getContentAsString(), "\"userId\":(\\d+)");
        String asstPass = extractFirst(invitedAsst.getResponse().getContentAsString(), "\"temporaryPassword\":\"([^\"]+)\"");
        mockMvc.perform(patch("/api/organizations/" + org1Id + "/members/" + asstId + "/status")
                        .header("Authorization", "Bearer " + t1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk());
        String asstToken = login("rep.assistant@eduroom.vn", asstPass);

        // Tạo thêm Buổi 2 (vắng) và Buổi 3 (sẽ hủy -> bị loại khỏi báo cáo)
        String day2 = LocalDate.of(2032, 5, 11).toString();
        String day3 = LocalDate.of(2032, 5, 12).toString();
        mockMvc.perform(post("/api/sessions")
                        .header("Authorization", "Bearer " + t1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + class1Id + ",\"title\":\"Buổi 2\","
                                + "\"startsAt\":\"" + day2 + "T09:00:00\",\"endsAt\":\"" + day2 + "T10:00:00\","
                                + "\"room\":\"Phòng 502\"}"))
                .andExpect(status().isCreated());
        MvcResult s3 = mockMvc.perform(post("/api/sessions")
                        .header("Authorization", "Bearer " + t1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + class1Id + ",\"title\":\"Buổi 3 Hủy\","
                                + "\"startsAt\":\"" + day3 + "T09:00:00\",\"endsAt\":\"" + day3 + "T10:00:00\","
                                + "\"room\":\"Phòng 503\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String session3Id = extractFirst(s3.getResponse().getContentAsString(), "\"id\":(\\d+)");
        mockMvc.perform(post("/api/sessions/" + session3Id + "/cancel")
                        .header("Authorization", "Bearer " + t1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("cancelled"));

        // Trợ giảng đánh dấu học sinh PRESENT cho Buổi 1
        mockMvc.perform(patch("/api/sessions/" + session1Id + "/attendances/" + studentId)
                        .header("Authorization", "Bearer " + asstToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PRESENT\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("present"));

        // Báo cáo học sinh: 2 buổi hợp lệ (loại buổi hủy), 1 present, 1 absent, byClass có 1 lớp
        mockMvc.perform(get("/api/reports/attendance/students/" + studentId)
                        .param("from", "2032-05-01")
                        .param("to", "2032-05-31")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sessionCount").value(2))
                .andExpect(jsonPath("$.present").value(1))
                .andExpect(jsonPath("$.absent").value(1))
                .andExpect(jsonPath("$.attendanceRate").value(50.0))
                .andExpect(jsonPath("$.byClass.length()").value(1))
                .andExpect(jsonPath("$.byClass[0].sessionCount").value(2));

        // Đóng khảo sát (POST /api/polls/{pollId}/close)
        mockMvc.perform(post("/api/sessions/" + session1Id + "/start")
                        .header("Authorization", "Bearer " + t1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recording\":false}"))
                .andExpect(status().isOk());
        MvcResult pollRes = mockMvc.perform(post("/api/sessions/" + session1Id + "/polls")
                        .header("Authorization", "Bearer " + t1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"Đóng poll?\",\"options\":[\"Có\",\"Không\"]}"))
                .andExpect(status().isCreated())
                .andReturn();
        String pollId = extractFirst(pollRes.getResponse().getContentAsString(), "\"id\":(\\d+)");
        String optionId = extractFirst(pollRes.getResponse().getContentAsString(), "\"options\":\\[\\{\"id\":(\\d+)");

        mockMvc.perform(post("/api/polls/" + pollId + "/close")
                        .header("Authorization", "Bearer " + t1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("closed"));
        mockMvc.perform(post("/api/polls/" + pollId + "/votes")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"optionId\":" + optionId + "}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("POLL_CLOSED"));

        // Xóa việc cần làm (DELETE /api/todos/{id}) đồng bộ todoCount của lớp
        MvcResult todoRes = mockMvc.perform(post("/api/todos")
                        .header("Authorization", "Bearer " + t1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Soạn đề kiểm tra\",\"classId\":" + class1Id + "}"))
                .andExpect(status().isCreated())
                .andReturn();
        String todoId = extractFirst(todoRes.getResponse().getContentAsString(), "\"id\":\"(\\d+)\"");

        mockMvc.perform(get("/api/classes/" + class1Id)
                        .header("Authorization", "Bearer " + t1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.todo").value(1));

        mockMvc.perform(delete("/api/todos/" + todoId)
                        .header("Authorization", "Bearer " + t1Token))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/classes/" + class1Id)
                        .header("Authorization", "Bearer " + t1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.todo").value(0));
    }

    private String createClass(String token, String orgId, String title) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/classes")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + title + "\",\"subject\":\"Toán học\",\"grade\":\"Lớp 10A\","
                                + "\"time\":\"09:00 – 10:00\",\"capacity\":20,\"organizationId\":" + orgId + "}"))
                .andExpect(status().isCreated())
                .andReturn();
        return extractFirst(res.getResponse().getContentAsString(), "\"id\":\"(\\d+)\"");
    }

    private String login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return extractFirst(result.getResponse().getContentAsString(), "\"accessToken\":\"([^\"]+)\"");
    }

    private static String extractFirst(String text, String regex) {
        Matcher matcher = Pattern.compile(regex).matcher(text);
        if (!matcher.find()) {
            throw new AssertionError("Không tìm thấy mẫu " + regex + " trong: " + text);
        }
        return matcher.group(1);
    }
}

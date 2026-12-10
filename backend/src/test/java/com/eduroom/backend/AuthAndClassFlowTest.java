package com.eduroom.backend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/** Luồng: đăng nhập giáo viên → xem lớp → tạo lớp/bài tập → học sinh nộp bài → giáo viên chấm. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthAndClassFlowTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void teacherFlow_login_listClasses_createAssignment_studentSubmits_teacherGrades() throws Exception {
        String teacherToken = login("chung@eduroom.vn", "Teacher123!");
        String adminToken = login("admin@eduroom.vn", "Admin123!");

        // Chưa đăng nhập → 401
        mockMvc.perform(get("/api/classes"))
                .andExpect(status().isUnauthorized());

        // Danh sách lớp đã seed (lớp Toán đầu tiên có 24 học sinh)
        MvcResult classesResult = mockMvc.perform(get("/api/classes")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").value("Toán 10 – Hàm số & Đồ thị"))
                .andExpect(jsonPath("$[0].students").value(24))
                .andReturn();
        String mathClassId = extractFirst(classesResult.getResponse().getContentAsString(), "\"id\":\"(\\d+)\"");

        // Đăng ký học sinh mới (vai trò bị ép về STUDENT) rồi ghi danh vào lớp Toán
        String registerBody = """
                {"email":"test.student@eduroom.vn","password":"Student123!","fullName":"Học Sinh Kiểm Thử","dateOfBirth":"2009-01-01"}
                """;
        MvcResult registerResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON).content(registerBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("STUDENT"))
                .andReturn();
        String studentId = extractFirst(registerResult.getResponse().getContentAsString(), "\"id\":(\\d+)");
        String studentToken = login("test.student@eduroom.vn", "Student123!");

        // Học sinh không tạo được lớp → 403
        mockMvc.perform(post("/api/classes")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Lớp trái phép\",\"subject\":\"Toán học\",\"grade\":\"Lớp 10A9\",\"time\":\"09:00 – 10:00\"}"))
                .andExpect(status().isForbidden());

        // Quản trị viên tổ chức mời học sinh vào tổ chức mẫu trước khi ghi danh (FR-ORG-03)
        MvcResult adminOrgResult = mockMvc.perform(get("/api/organizations/mine")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        String adminOrgId = extractFirst(adminOrgResult.getResponse().getContentAsString(), "\"id\":(\\d+)");
        mockMvc.perform(post("/api/organizations/" + adminOrgId + "/members")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test.student@eduroom.vn\",\"fullName\":\"Học Sinh Kiểm Thử\",\"role\":\"STUDENT\"}"))
                .andExpect(status().isCreated());

        // Giáo viên ghi danh học sinh vào lớp Toán
        mockMvc.perform(post("/api/classes/" + mathClassId + "/enrollments")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentId\":" + studentId + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("test.student@eduroom.vn"));

        // Học sinh chưa thuộc tổ chức thì không được ghi danh vào lớp (tenant check BR-09)
        String registerOtherBody = """
                {"email":"test.student2@eduroom.vn","password":"Student123!","fullName":"Học Sinh Hai","dateOfBirth":"2009-02-02"}
                """;
        MvcResult registerOtherResult = mockMvc.perform(post("/api/auth/register")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerOtherBody))
                .andExpect(status().isCreated())
                .andReturn();
        String otherStudentId = extractFirst(registerOtherResult.getResponse().getContentAsString(), "\"id\":(\\d+)");
        mockMvc.perform(post("/api/classes/" + mathClassId + "/enrollments")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentId\":" + otherStudentId + "}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("NOT_ORG_MEMBER"));

        // Giáo viên tạo bài tập mới với hạn nộp tương lai
        String dueAt = java.time.LocalDateTime.now().plusDays(2).toString();
        MvcResult assignmentResult = mockMvc.perform(post("/api/assignments")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + mathClassId + ",\"title\":\"Bài kiểm thử API\","
                                + "\"type\":\"Trắc nghiệm\",\"dueAt\":\"" + dueAt + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Bài kiểm thử API"))
                .andReturn();
        String assignmentId = extractFirst(assignmentResult.getResponse().getContentAsString(), "\"id\":\"(\\d+)\"");

        // Học sinh nộp bài
        MvcResult submitResult = mockMvc.perform(post("/api/assignments/" + assignmentId + "/submissions")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Bài làm kiểm thử\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.graded").value(false))
                .andReturn();
        String submissionId = extractFirst(submitResult.getResponse().getContentAsString(), "\"id\":(\\d+)");

        // Giáo viên chấm 9.5 điểm
        mockMvc.perform(patch("/api/assignments/submissions/" + submissionId + "/grade")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"score\":9.5,\"feedback\":\"Tốt\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.score").value(9.5))
                .andExpect(jsonPath("$.graded").value(true));

        // Bài tập giờ có 1 học sinh đã nộp (cộng với số học sinh mới ghi danh)
        mockMvc.perform(get("/api/assignments/" + assignmentId)
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.submitted").value(Matchers.greaterThanOrEqualTo(1)));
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

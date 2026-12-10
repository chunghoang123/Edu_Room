package com.eduroom.backend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.LocalDateTime;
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

/**
 * Kiểm thử các quy tắc nghiệp vụ cốt lõi của MVP:
 * BR-01 sức chứa lớp, BR-02 trùng lịch, BR-05 nộp muộn, BR-10 đồng thuận ghi hình,
 * điểm tối đa theo bài và công bố điểm (FR-LMS-02/04), quên/đặt lại mật khẩu.
 * Dùng giáo viên mới để không phụ thuộc lịch seed của tài khoản mẫu.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BusinessRulesFlowTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void capacity_conflict_late_maxScore_publishGrades_consentRevocation_passwordReset() throws Exception {
        // Giáo viên mới tự động có tổ chức cá nhân (FR-ORG-02)
        MvcResult registerTeacher = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"rules.teacher@eduroom.vn","password":"Teacher123!",
                                 "fullName":"Giáo Viên Quy Tắc","role":"TEACHER"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("TEACHER"))
                .andExpect(jsonPath("$.organizations.length()").value(1))
                .andReturn();
        String teacherToken = extractFirst(registerTeacher.getResponse().getContentAsString(),
                "\"accessToken\":\"([^\"]+)\"");

        mockMvc.perform(get("/api/organizations/mine")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].myRole").value("ADMIN"));
        MvcResult orgs = mockMvc.perform(get("/api/organizations/mine")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andReturn();
        String orgId = extractFirst(orgs.getResponse().getContentAsString(), "\"id\":(\\d+)");

        // Lớp chỉ còn 2 chỗ (BR-01)
        MvcResult classResult = mockMvc.perform(post("/api/classes")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Lớp Quy Tắc\",\"subject\":\"Toán học\",\"grade\":\"Lớp 12X\","
                                + "\"time\":\"02:00 – 03:00\",\"capacity\":2,\"organizationId\":" + orgId + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.capacity").value(2))
                .andExpect(jsonPath("$.organizationId").value(Integer.parseInt(orgId)))
                .andReturn();
        String classId = extractFirst(classResult.getResponse().getContentAsString(), "\"id\":\"(\\d+)\"");

        String studentA = registerStudent("rules.student.a@eduroom.vn", "Học Sinh A");
        String studentB = registerStudent("rules.student.b@eduroom.vn", "Học Sinh B");
        String studentC = registerStudent("rules.student.c@eduroom.vn", "Học Sinh C");
        String studentAToken = login("rules.student.a@eduroom.vn", "Student123!");
        String studentBToken = login("rules.student.b@eduroom.vn", "Student123!");

        // Học sinh phải là thành viên của tổ chức trước khi ghi danh (tenant check BR-09)
        addOrgMember(teacherToken, orgId, "rules.student.a@eduroom.vn", "Học Sinh A");
        addOrgMember(teacherToken, orgId, "rules.student.b@eduroom.vn", "Học Sinh B");
        addOrgMember(teacherToken, orgId, "rules.student.c@eduroom.vn", "Học Sinh C");

        enroll(teacherToken, classId, studentA);
        enroll(teacherToken, classId, studentB);
        mockMvc.perform(post("/api/classes/" + classId + "/enrollments")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentId\":" + studentC + "}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CLASS_FULL"));

        // BR-02: trùng lịch cùng giáo viên bị từ chối
        String farDay = LocalDate.of(2030, 1, 7).toString();
        mockMvc.perform(post("/api/sessions")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + classId + ",\"title\":\"Buổi 1\","
                                + "\"startsAt\":\"" + farDay + "T02:00:00\","
                                + "\"endsAt\":\"" + farDay + "T03:00:00\",\"room\":\"Phòng 999\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/sessions")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + classId + ",\"title\":\"Buổi trùng\","
                                + "\"startsAt\":\"" + farDay + "T02:30:00\","
                                + "\"endsAt\":\"" + farDay + "T03:30:00\",\"room\":\"Phòng 999\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SCHEDULE_CONFLICT"));

        // BR-05 + điểm danh: buổi học đã bắt đầu 20 phút, học sinh vào muộn
        String liveStartsAt = LocalDateTime.now().minusMinutes(20).withNano(0).toString();
        String liveEndsAt = LocalDateTime.now().plusMinutes(40).withNano(0).toString();
        MvcResult liveSession = mockMvc.perform(post("/api/sessions")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + classId + ",\"title\":\"Buổi đang diễn ra\","
                                + "\"startsAt\":\"" + liveStartsAt + "\",\"endsAt\":\"" + liveEndsAt
                                + "\",\"room\":\"Phòng 998\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String liveSessionId = extractFirst(liveSession.getResponse().getContentAsString(), "\"id\":(\\d+)");
        mockMvc.perform(post("/api/sessions/" + liveSessionId + "/start")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recording\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("live"));
        mockMvc.perform(post("/api/sessions/" + liveSessionId + "/join")
                        .header("Authorization", "Bearer " + studentAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("late"));
        mockMvc.perform(post("/api/sessions/" + liveSessionId + "/leave")
                        .header("Authorization", "Bearer " + studentAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.durationSeconds").value(Matchers.greaterThanOrEqualTo(0)));
        mockMvc.perform(post("/api/sessions/" + liveSessionId + "/end")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ended"));

        // FR-LMS-02: điểm tối đa theo bài; FR-LMS-04: ẩn điểm tới khi công bố
        String dueAt = LocalDateTime.now().plusDays(2).withNano(0).toString();
        MvcResult assignment = mockMvc.perform(post("/api/assignments")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + classId + ",\"title\":\"Bài 5 điểm\","
                                + "\"type\":\"Tự luận\",\"dueAt\":\"" + dueAt + "\",\"maxScore\":5}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.maxScore").value(5.0))
                .andExpect(jsonPath("$.gradesPublished").value(false))
                .andReturn();
        String assignmentId = extractFirst(assignment.getResponse().getContentAsString(), "\"id\":\"(\\d+)\"");

        MvcResult submission = mockMvc.perform(post("/api/assignments/" + assignmentId + "/submissions")
                        .header("Authorization", "Bearer " + studentAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Bài làm của A\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.late").value(false))
                .andReturn();
        String submissionId = extractFirst(submission.getResponse().getContentAsString(), "\"id\":(\\d+)");

        mockMvc.perform(patch("/api/assignments/submissions/" + submissionId + "/grade")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"score\":6}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_SCORE"));
        mockMvc.perform(patch("/api/assignments/submissions/" + submissionId + "/grade")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"score\":4.5,\"feedback\":\"Khá\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.score").value(4.5));

        mockMvc.perform(get("/api/assignments/" + assignmentId + "/submissions")
                        .header("Authorization", "Bearer " + studentAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].score").value(Matchers.nullValue()))
                .andExpect(jsonPath("$[0].graded").value(false));
        mockMvc.perform(patch("/api/assignments/" + assignmentId + "/publish")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"published\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gradesPublished").value(true));
        mockMvc.perform(get("/api/assignments/" + assignmentId + "/submissions")
                        .header("Authorization", "Bearer " + studentAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].score").value(4.5))
                .andExpect(jsonPath("$[0].graded").value(true));

        // BR-05: nộp sau hạn vẫn được nhận và đánh dấu late
        String pastDue = LocalDateTime.now().minusDays(1).withNano(0).toString();
        MvcResult lateAssignment = mockMvc.perform(post("/api/assignments")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + classId + ",\"title\":\"Bài quá hạn\","
                                + "\"type\":\"Tự luận\",\"dueAt\":\"" + pastDue + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String lateAssignmentId = extractFirst(lateAssignment.getResponse().getContentAsString(),
                "\"id\":\"(\\d+)\"");
        mockMvc.perform(post("/api/assignments/" + lateAssignmentId + "/submissions")
                        .header("Authorization", "Bearer " + studentBToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Bài làm muộn của B\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.late").value(true));

        // BR-10: thu hồi đồng thuận phải chặn ghi hình ngay cả khi trước đó đã đồng ý
        String futureStartsAt = LocalDate.of(2031, 2, 2).atTime(2, 0).toString();
        String futureEndsAt = LocalDate.of(2031, 2, 2).atTime(3, 0).toString();
        MvcResult futureSession = mockMvc.perform(post("/api/sessions")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + classId + ",\"title\":\"Buổi ghi hình\","
                                + "\"startsAt\":\"" + futureStartsAt + "\",\"endsAt\":\"" + futureEndsAt
                                + "\",\"room\":\"Phòng 997\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String futureSessionId = extractFirst(futureSession.getResponse().getContentAsString(), "\"id\":(\\d+)");

        MvcResult consentA = consent(studentAToken, futureSessionId, true);
        String consentAId = extractFirst(consentA.getResponse().getContentAsString(), "\"id\":(\\d+)");
        consent(studentBToken, futureSessionId, true);
        MvcResult revoked = consent(studentAToken, futureSessionId, false);
        if (!extractFirst(revoked.getResponse().getContentAsString(), "\"id\":(\\d+)").equals(consentAId)) {
            throw new AssertionError("Thu hồi đồng thuận phải cập nhật bản ghi cũ thay vì tạo bản ghi mới");
        }
        mockMvc.perform(post("/api/sessions/" + futureSessionId + "/start")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recording\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("CONSENT_REQUIRED"));

        // Quên/đặt lại mật khẩu (dev trả token trực tiếp)
        MvcResult forgot = mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"rules.student.c@eduroom.vn\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String resetToken = extractFirst(forgot.getResponse().getContentAsString(),
                "\"resetToken\":\"([^\"]+)\"");
        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + resetToken + "\",\"newPassword\":\"NewStudent123!\"}"))
                .andExpect(status().isNoContent());
        login("rules.student.c@eduroom.vn", "NewStudent123!");
    }

    private String registerStudent(String email, String fullName) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"Student123!\","
                                + "\"fullName\":\"" + fullName + "\",\"role\":\"STUDENT\","
                                + "\"dateOfBirth\":\"2009-04-04\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("STUDENT"))
                .andReturn();
        return extractFirst(result.getResponse().getContentAsString(), "\"id\":(\\d+)");
    }

    private void enroll(String teacherToken, String classId, String studentId) throws Exception {
        mockMvc.perform(post("/api/classes/" + classId + "/enrollments")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentId\":" + studentId + "}"))
                .andExpect(status().isCreated());
    }

    private void addOrgMember(String teacherToken, String orgId, String email, String fullName) throws Exception {
        mockMvc.perform(post("/api/organizations/" + orgId + "/members")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"fullName\":\"" + fullName + "\",\"role\":\"STUDENT\"}"))
                .andExpect(status().isCreated());
    }

    private MvcResult consent(String token, String sessionId, boolean granted) throws Exception {
        return mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sessionId\":" + sessionId + ",\"purpose\":\"RECORDING\","
                                + "\"granted\":" + granted + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.granted").value(granted))
                .andReturn();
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

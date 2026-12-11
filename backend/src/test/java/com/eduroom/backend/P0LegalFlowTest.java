package com.eduroom.backend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/** Luồng P0 pháp lý: ngày sinh/xác minh tuổi (FR-ORG-12), Consent người giám hộ (FR-ORG-10/BR-10),
 * cờ tổ chức (FR-ORG-11) và thông báo in-app (FR-ACA-11). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class P0LegalFlowTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private com.eduroom.backend.config.DataInitializer dataInitializer;

    @Test
    void registerStudent_withoutDateOfBirth_rejected() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"p0.nodob@eduroom.vn\",\"password\":\"Student123!\","
                                + "\"fullName\":\"Học Sinh Chưa Có Ngày Sinh\",\"role\":\"STUDENT\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("DATE_OF_BIRTH_REQUIRED"));
    }

    @Test
    void registerStudent_withFutureDateOfBirth_rejected() throws Exception {
        String future = java.time.LocalDate.now().plusDays(1).toString();
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"p0.futuredob@eduroom.vn\",\"password\":\"Student123!\","
                                + "\"fullName\":\"Học Sinh Ngày Sinh Tương Lai\",\"role\":\"STUDENT\","
                                + "\"dateOfBirth\":\"" + future + "\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void teacherWithoutDateOfBirth_thenPatchSupplement() throws Exception {
        // Giáo viên đăng ký không bắt buộc ngày sinh; bổ sung sau qua PATCH /auth/me khi còn null.
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"p0.hasdob@eduroom.vn\",\"password\":\"Teacher123!\","
                                + "\"fullName\":\"Giáo Viên Chưa Ngày Sinh\",\"role\":\"TEACHER\"}"))
                .andExpect(status().isCreated());

        String token = login("p0.hasdob@eduroom.vn", "Teacher123!");
        mockMvc.perform(patch("/api/auth/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dateOfBirth\":\"2008-05-20\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dateOfBirth").value("2008-05-20"));

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dateOfBirth").value("2008-05-20"));
    }

    @Test
    void patchDateOfBirth_whenAlreadySet_rejected() throws Exception {
        // Đã khai ngày sinh thì không tự sửa sang tuổi khác để qua cổng giám hộ (I2).
        registerStudent("p0.alreadyset@eduroom.vn", "2016-01-01");
        String token = login("p0.alreadyset@eduroom.vn", "Student123!");
        mockMvc.perform(patch("/api/auth/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dateOfBirth\":\"2000-01-01\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("DATE_OF_BIRTH_ALREADY_SET"));
    }

    @Test
    void invitedStudent_nullDateOfBirth_selfConsentBlocked_thenSupplementThenConsent() throws Exception {
        String teacherToken = registerTeacher("p0.invited.teacher@eduroom.vn");
        String orgId = firstOrgId(teacherToken);

        // Org-ADMIN tạo học sinh mới qua lời mời: tài khoản có mật khẩu tạm, chưa có ngày sinh.
        MvcResult invited = mockMvc.perform(post("/api/organizations/" + orgId + "/members")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"p0.invited.student@eduroom.vn\","
                                + "\"fullName\":\"Học Sinh Được Mời\",\"role\":\"STUDENT\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String tempPassword = extractFirst(invited.getResponse().getContentAsString(),
                "\"temporaryPassword\":\"([^\"]+)\"");
        String studentToken = login("p0.invited.student@eduroom.vn", tempPassword);

        // Chưa rõ tuổi -> không tự đồng thuận được.
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"RECORDING\",\"granted\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("GUARDIAN_CONSENT_REQUIRED"));

        // Bổ sung ngày sinh (>=16) rồi tự đồng thuận bình thường.
        mockMvc.perform(patch("/api/auth/me")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dateOfBirth\":\"2008-01-01\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"RECORDING\",\"granted\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("VALID"));
    }

    @Test
    void consentOnBehalf_crossOrganizationSpoof_rejected() throws Exception {
        // Tổ chức nạn nhân + học sinh, và kẻ tấn công tự có tổ chức riêng làm org-ADMIN của mình.
        String victimTeacherToken = registerTeacher("p0.spoof.victim@eduroom.vn");
        String victimOrgId = firstOrgId(victimTeacherToken);
        String victimClassId = createClass(victimTeacherToken, victimOrgId, "Lớp Nạn Nhân");
        String victimStudentId = registerStudent("p0.spoof.student@eduroom.vn", "2008-01-01");
        addMember(victimTeacherToken, victimOrgId, "p0.spoof.student@eduroom.vn", "STUDENT");
        enroll(victimTeacherToken, victimClassId, victimStudentId);

        String attackerToken = registerTeacher("p0.spoof.attacker@eduroom.vn");
        String attackerOrgId = firstOrgId(attackerToken);

        // Giả mạo organizationId của mình khi ghi hộ toàn cục -> 400 (không tin client chọn tổ chức).
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + attackerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"subjectUserId\":" + victimStudentId
                                + ",\"organizationId\":" + attackerOrgId
                                + ",\"purpose\":\"RECORDING\",\"granted\":true,\"givenBy\":\"GUARDIAN\","
                                + "\"guardianName\":\"Kẻ Giả Mạo\",\"guardianContact\":\"0900000000\","
                                + "\"childAssent\":true}"))
                .andExpect(status().isBadRequest());

        // Không gửi organizationId cũng bị chặn vì không phải org-ADMIN của tổ chức chủ thể.
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + attackerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"subjectUserId\":" + victimStudentId
                                + ",\"purpose\":\"RECORDING\",\"granted\":true,\"givenBy\":\"GUARDIAN\","
                                + "\"guardianName\":\"Kẻ Giả Mạo\",\"guardianContact\":\"0900000000\","
                                + "\"childAssent\":true}"))
                .andExpect(status().isForbidden());

        // Giả mạo cả khi kèm sessionId của buổi thuộc tổ chức nạn nhân.
        String victimSessionId = createSession(victimTeacherToken, victimClassId, "Buổi nạn nhân", 7);
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + attackerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"subjectUserId\":" + victimStudentId
                                + ",\"sessionId\":" + victimSessionId
                                + ",\"organizationId\":" + attackerOrgId
                                + ",\"purpose\":\"RECORDING\",\"granted\":true,\"givenBy\":\"GUARDIAN\","
                                + "\"guardianName\":\"Kẻ Giả Mạo\",\"guardianContact\":\"0900000000\","
                                + "\"childAssent\":true}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void aiConsent_orgDisablesAi_blocked() throws Exception {
        String teacherToken = registerTeacher("p0.ai.teacher@eduroom.vn");
        String orgId = firstOrgId(teacherToken);
        mockMvc.perform(patch("/api/organizations/" + orgId + "/settings")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"allowAi\":false}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"AI_SUMMARY\",\"granted\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("AI_DISABLED_BY_ORG"));
    }

    @Test
    void orgSettings_defaultsAndUpdate_onlyOrgAdmin() throws Exception {
        MvcResult registerTeacher = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"p0.orgadmin@eduroom.vn\",\"password\":\"Teacher123!\","
                                + "\"fullName\":\"Giáo Viên Tổ Chức\",\"role\":\"TEACHER\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.organizations[0].timezone").value("Asia/Ho_Chi_Minh"))
                .andExpect(jsonPath("$.organizations[0].allowRecording").value(true))
                .andExpect(jsonPath("$.organizations[0].allowAi").value(true))
                .andExpect(jsonPath("$.organizations[0].recordingRetentionDays").value(365))
                .andReturn();
        String teacherBody = registerTeacher.getResponse().getContentAsString();
        String teacherToken = extractFirst(teacherBody, "\"accessToken\":\"([^\"]+)\"");
        String orgId = extractFirst(teacherBody, "\"organizations\":\\[\\{\"id\":(\\d+)");

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"p0.orgstudent@eduroom.vn\",\"password\":\"Student123!\","
                                + "\"fullName\":\"Học Sinh Tổ Chức\",\"role\":\"STUDENT\","
                                + "\"dateOfBirth\":\"2009-01-01\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/organizations/" + orgId + "/members")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"p0.orgstudent@eduroom.vn\","
                                + "\"fullName\":\"Học Sinh Tổ Chức\",\"role\":\"STUDENT\"}"))
                .andExpect(status().isCreated());
        String studentToken = login("p0.orgstudent@eduroom.vn", "Student123!");

        // Thành viên thường không sửa được settings tổ chức
        mockMvc.perform(patch("/api/organizations/" + orgId + "/settings")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"allowRecording\":false}"))
                .andExpect(status().isForbidden());

        // Org-ADMIN sửa được và giá trị mới phản ánh qua GET
        mockMvc.perform(patch("/api/organizations/" + orgId + "/settings")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"timezone\":\"Asia/Ho_Chi_Minh\",\"allowRecording\":false,"
                                + "\"allowAi\":false,\"recordingRetentionDays\":180}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.allowRecording").value(false))
                .andExpect(jsonPath("$.allowAi").value(false))
                .andExpect(jsonPath("$.recordingRetentionDays").value(180));
        mockMvc.perform(get("/api/organizations/" + orgId)
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.allowRecording").value(false));

        // Validate timezone và khoảng retention
        mockMvc.perform(patch("/api/organizations/" + orgId + "/settings")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"timezone\":\"Nowhere/Xyz\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_TIMEZONE"));
        mockMvc.perform(patch("/api/organizations/" + orgId + "/settings")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recordingRetentionDays\":0}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(patch("/api/organizations/" + orgId + "/settings")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recordingRetentionDays\":9999}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void consentGuardianRules_under16Over16_andOnBehalfOnlyOrgAdmin() throws Exception {
        String teacherToken = registerTeacher("p0.consent.teacher@eduroom.vn");
        String orgId = firstOrgId(teacherToken);
        String classId = createClass(teacherToken, orgId, "Lớp Consent");

        String under16Id = registerStudent("p0.consent.u16@eduroom.vn", "2016-01-01");
        String over16Id = registerStudent("p0.consent.o16@eduroom.vn", "2008-01-01");
        addMember(teacherToken, orgId, "p0.consent.u16@eduroom.vn", "STUDENT");
        addMember(teacherToken, orgId, "p0.consent.o16@eduroom.vn", "STUDENT");
        enroll(teacherToken, classId, under16Id);
        enroll(teacherToken, classId, over16Id);
        String under16Token = login("p0.consent.u16@eduroom.vn", "Student123!");
        String over16Token = login("p0.consent.o16@eduroom.vn", "Student123!");

        // Dưới 16 tự đồng ý -> bị chặn
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + under16Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"RECORDING\",\"granted\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("GUARDIAN_CONSENT_REQUIRED"));

        // Dưới 16, đủ 7 tuổi: có giám hộ nhưng thiếu đồng thuận của trẻ -> chặn
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + under16Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(guardianBody(null, false)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("GUARDIAN_CONSENT_REQUIRED"));

        // Đủ giám hộ + childAssent -> VALID
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + under16Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(guardianBody(null, true)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("VALID"))
                .andExpect(jsonPath("$.givenBy").value("GUARDIAN"))
                .andExpect(jsonPath("$.userId").value(Integer.parseInt(under16Id)))
                .andExpect(jsonPath("$.organizationId").value(Integer.parseInt(orgId)));

        // Giáo viên thường trong tổ chức không ghi hộ được (chỉ org-ADMIN)
        registerTeacher("p0.consent.teacher2@eduroom.vn");
        addMember(teacherToken, orgId, "p0.consent.teacher2@eduroom.vn", "TEACHER");
        String teacher2Token = login("p0.consent.teacher2@eduroom.vn", "Teacher123!");
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + teacher2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(guardianBody(under16Id, true)))
                .andExpect(status().isForbidden());

        // Org-ADMIN ghi hộ được cho học sinh
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(guardianBody(under16Id, true)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId").value(Integer.parseInt(under16Id)));

        // Từ đủ 16 tự đồng ý được
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + over16Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"RECORDING\",\"granted\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("VALID"));

        // guardianUserId không tồn tại -> 400
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + over16Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"RECORDING\",\"granted\":true,"
                                + "\"guardianUserId\":999999999}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void recordingGate_globalConsentCounts_sessionWithdrawnOverrides_orgFlagBlocks() throws Exception {
        String teacherToken = registerTeacher("p0.gate.teacher@eduroom.vn");
        String orgId = firstOrgId(teacherToken);
        String classId = createClass(teacherToken, orgId, "Lớp Cổng Ghi Hình");
        String studentId = registerStudent("p0.gate.student@eduroom.vn", "2008-06-06");
        addMember(teacherToken, orgId, "p0.gate.student@eduroom.vn", "STUDENT");
        enroll(teacherToken, classId, studentId);
        String studentToken = login("p0.gate.student@eduroom.vn", "Student123!");

        // Consent toàn cục VALID giúp mở cổng ghi hình cho buổi học
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"RECORDING\",\"granted\":true}"))
                .andExpect(status().isCreated());
        String session1 = createSession(teacherToken, classId, "Buổi toàn cục", 1);
        mockMvc.perform(post("/api/sessions/" + session1 + "/start")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recording\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recording").value(true));
        mockMvc.perform(post("/api/sessions/" + session1 + "/end")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk());

        // Thu hồi theo đúng buổi thắng consent toàn cục
        String session2 = createSession(teacherToken, classId, "Buổi thu hồi", 2);
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sessionId\":" + session2 + ",\"purpose\":\"RECORDING\",\"granted\":false}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("WITHDRAWN"));
        mockMvc.perform(post("/api/sessions/" + session2 + "/start")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recording\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("CONSENT_REQUIRED"));

        // Tổ chức tắt ghi hình -> chặn cứng kể cả đã đủ consent
        mockMvc.perform(patch("/api/organizations/" + orgId + "/settings")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"allowRecording\":false}"))
                .andExpect(status().isOk());
        String session3 = createSession(teacherToken, classId, "Buổi bị tổ chức chặn", 3);
        mockMvc.perform(post("/api/sessions/" + session3 + "/start")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recording\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("RECORDING_DISABLED_BY_ORG"));
    }

    @Test
    void notifications_classEvents_reachEnrolledStudents_markReadOnlyOwner() throws Exception {
        String teacherToken = registerTeacher("p0.notif.teacher@eduroom.vn");
        String orgId = firstOrgId(teacherToken);
        String classId = createClass(teacherToken, orgId, "Lớp Thông Báo");
        String studentAId = registerStudent("p0.notif.a@eduroom.vn", "2009-01-01");
        String studentBId = registerStudent("p0.notif.b@eduroom.vn", "2009-02-02");
        addMember(teacherToken, orgId, "p0.notif.a@eduroom.vn", "STUDENT");
        addMember(teacherToken, orgId, "p0.notif.b@eduroom.vn", "STUDENT");
        enroll(teacherToken, classId, studentAId);
        enroll(teacherToken, classId, studentBId);
        String studentAToken = login("p0.notif.a@eduroom.vn", "Student123!");
        String studentBToken = login("p0.notif.b@eduroom.vn", "Student123!");

        // Tạo buổi học -> học sinh nhận thông báo, giáo viên tạo không tự nhận
        String sessionId = createSession(teacherToken, classId, "Buổi thông báo", 5);
        mockMvc.perform(get("/api/notifications").header("Authorization", "Bearer " + studentAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].type").value("SESSION_CREATED"))
                .andExpect(jsonPath("$[0].read").value(false));
        mockMvc.perform(get("/api/notifications/unread-count")
                        .header("Authorization", "Bearer " + studentAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(1));
        mockMvc.perform(get("/api/notifications/unread-count")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(0));

        // Hủy buổi học -> thêm SESSION_CANCELLED
        mockMvc.perform(post("/api/sessions/" + sessionId + "/cancel")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/notifications/unread-count")
                        .header("Authorization", "Bearer " + studentAToken))
                .andExpect(jsonPath("$.count").value(2));

        // Tạo bài tập -> ASSIGNMENT_CREATED; công bố điểm -> GRADES_PUBLISHED
        String dueAt = java.time.LocalDateTime.now().plusDays(2).withNano(0).toString();
        MvcResult assignment = mockMvc.perform(post("/api/assignments")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + classId + ",\"title\":\"Bài thông báo\","
                                + "\"type\":\"Tự luận\",\"dueAt\":\"" + dueAt + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String assignmentId = extractFirst(assignment.getResponse().getContentAsString(),
                "\"id\":\"(\\d+)\"");
        mockMvc.perform(post("/api/assignments/" + assignmentId + "/submissions")
                        .header("Authorization", "Bearer " + studentAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Bài làm thông báo\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(patch("/api/assignments/" + assignmentId + "/publish")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"published\":true}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/notifications/unread-count")
                        .header("Authorization", "Bearer " + studentAToken))
                .andExpect(jsonPath("$.count").value(4));
        mockMvc.perform(get("/api/notifications").header("Authorization", "Bearer " + studentAToken))
                .andExpect(jsonPath("$[0].type").value("GRADES_PUBLISHED"));

        // Đánh dấu đã đọc: chỉ chủ sở hữu; người khác nhận 404
        MvcResult mine = mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + studentAToken))
                .andExpect(status().isOk())
                .andReturn();
        String firstId = extractFirst(mine.getResponse().getContentAsString(), "\"id\":(\\d+)");
        mockMvc.perform(patch("/api/notifications/" + firstId + "/read")
                        .header("Authorization", "Bearer " + studentBToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/notifications/" + firstId + "/read")
                        .header("Authorization", "Bearer " + studentAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.read").value(true));
        mockMvc.perform(patch("/api/notifications/read-all")
                        .header("Authorization", "Bearer " + studentAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").value(3));
        mockMvc.perform(get("/api/notifications/unread-count")
                        .header("Authorization", "Bearer " + studentAToken))
                .andExpect(jsonPath("$.count").value(0));
    }

    @Test
    void orgConsentList_onlyOrgAdminOfThatOrg() throws Exception {
        String teacherToken = registerTeacher("p0.orgconsent.teacher@eduroom.vn");
        String orgId = firstOrgId(teacherToken);
        String classId = createClass(teacherToken, orgId, "Lớp Consent Org");
        String studentId = registerStudent("p0.orgconsent.student@eduroom.vn", "2008-01-01");
        addMember(teacherToken, orgId, "p0.orgconsent.student@eduroom.vn", "STUDENT");
        enroll(teacherToken, classId, studentId);
        String studentToken = login("p0.orgconsent.student@eduroom.vn", "Student123!");

        // myStatus của org-ADMIN đang ACTIVE phải xuất hiện trong /organizations/mine
        mockMvc.perform(get("/api/organizations/mine")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].myRole").value("ADMIN"))
                .andExpect(jsonPath("$[0].myStatus").value("ACTIVE"));

        // Học sinh tự đồng thuận toàn cục (org suy ra là org đầu tiên của học sinh = org này)
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"RECORDING\",\"granted\":true}"))
                .andExpect(status().isCreated());

        // Org-ADMIN của tổ chức xem được danh sách consent của tổ chức
        mockMvc.perform(get("/api/consents/organization/" + orgId)
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.userId == " + studentId + ")].organizationId")
                        .value(org.hamcrest.Matchers.contains(Integer.parseInt(orgId))));

        // Giáo viên của tổ chức khác và chính học sinh đều bị 403
        String otherTeacherToken = registerTeacher("p0.orgconsent.other@eduroom.vn");
        mockMvc.perform(get("/api/consents/organization/" + orgId)
                        .header("Authorization", "Bearer " + otherTeacherToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/consents/organization/" + orgId)
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isForbidden());

        // Global ADMIN xem được mọi tổ chức
        String adminToken = login("admin@eduroom.vn", "Admin123!");
        mockMvc.perform(get("/api/consents/organization/" + orgId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }

    @Test
    void auditByOrg_permissions() throws Exception {
        String teacherToken = registerTeacher("p0.auditorg.teacher@eduroom.vn");
        String orgId = firstOrgId(teacherToken);
        String otherToken = registerTeacher("p0.auditorg.other@eduroom.vn");

        // Org-ADMIN đọc audit đúng tổ chức của mình (nội dung dòng kiểm ở Task 2)
        mockMvc.perform(get("/api/audit-logs?organizationId=" + orgId)
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk());

        // Org-ADMIN của tổ chức khác bị 403; không truyền organizationId cũng bị 403
        mockMvc.perform(get("/api/audit-logs?organizationId=" + orgId)
                        .header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/audit-logs")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isForbidden());

        // Global ADMIN đọc không lọc vẫn được
        String adminToken = login("admin@eduroom.vn", "Admin123!");
        mockMvc.perform(get("/api/audit-logs")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }

    @Test
    void consentOnBehalf_multiOrgLandsInChosenOrg() throws Exception {
        // Tổ chức V (tổ chức đầu tiên của học sinh) và tổ chức B (nơi org-admin ghi hộ)
        String victimTeacherToken = registerTeacher("p0.multorg.v@eduroom.vn");
        String victimOrgId = firstOrgId(victimTeacherToken);
        String studentId = registerStudent("p0.multorg.student@eduroom.vn", "2008-01-01");
        addMember(victimTeacherToken, victimOrgId, "p0.multorg.student@eduroom.vn", "STUDENT");

        String orgBTeacherToken = registerTeacher("p0.multorg.b@eduroom.vn");
        String orgBId = firstOrgId(orgBTeacherToken);
        addMember(orgBTeacherToken, orgBId, "p0.multorg.student@eduroom.vn", "STUDENT");

        // Org-ADMIN của B ghi hộ với organizationId=B: consent phải rơi vào B dù B không phải tổ chức đầu tiên của học sinh
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + orgBTeacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"subjectUserId\":" + studentId
                                + ",\"organizationId\":" + orgBId
                                + ",\"purpose\":\"RECORDING\",\"granted\":true,\"givenBy\":\"GUARDIAN\","
                                + "\"guardianName\":\"Phụ huynh B\",\"guardianContact\":\"0900000000\","
                                + "\"childAssent\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.organizationId").value(Integer.parseInt(orgBId)));

        // Danh sách consent của B chứa dòng này; của V không chứa
        mockMvc.perform(get("/api/consents/organization/" + orgBId)
                        .header("Authorization", "Bearer " + orgBTeacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.userId == " + studentId + ")].organizationId")
                        .value(org.hamcrest.Matchers.contains(Integer.parseInt(orgBId))));
        mockMvc.perform(get("/api/consents/organization/" + victimOrgId)
                        .header("Authorization", "Bearer " + victimTeacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.userId == " + studentId + ")]").value(org.hamcrest.Matchers.empty()));
    }

    @Test
    void auditRows_carryOrganizationId() throws Exception {
        String teacherToken = registerTeacher("p0.auditrows.teacher@eduroom.vn");
        String orgId = firstOrgId(teacherToken);
        String classId = createClass(teacherToken, orgId, "Lớp Audit Org");
        String studentId = registerStudent("p0.auditrows.student@eduroom.vn", "2008-01-01");
        addMember(teacherToken, orgId, "p0.auditrows.student@eduroom.vn", "STUDENT");
        enroll(teacherToken, classId, studentId);
        String studentToken = login("p0.auditrows.student@eduroom.vn", "Student123!");

        // settings + buổi học + bài tập + consent đều thuộc tổ chức -> audit theo org phải chứa các action này
        mockMvc.perform(patch("/api/organizations/" + orgId + "/settings")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"allowAi\":false}"))
                .andExpect(status().isOk());
        String sessionId = createSession(teacherToken, classId, "Buổi audit", 9);
        String dueAt = java.time.LocalDateTime.now().plusDays(2).withNano(0).toString();
        mockMvc.perform(post("/api/assignments")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + classId + ",\"title\":\"Bài audit\","
                                + "\"type\":\"Tự luận\",\"dueAt\":\"" + dueAt + "\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"RECORDING\",\"granted\":true}"))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/audit-logs?organizationId=" + orgId + "&size=100")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.action == 'ORG_SETTINGS_UPDATED')]")
                        .value(org.hamcrest.Matchers.not(org.hamcrest.Matchers.empty())))
                .andExpect(jsonPath("$[?(@.action == 'CLASS_CREATED')]")
                        .value(org.hamcrest.Matchers.not(org.hamcrest.Matchers.empty())))
                .andExpect(jsonPath("$[?(@.action == 'SESSION_CREATED')]")
                        .value(org.hamcrest.Matchers.not(org.hamcrest.Matchers.empty())))
                .andExpect(jsonPath("$[?(@.action == 'ASSIGNMENT_CREATED')]")
                        .value(org.hamcrest.Matchers.not(org.hamcrest.Matchers.empty())))
                .andExpect(jsonPath("$[?(@.action == 'CONSENT_GRANTED')]")
                        .value(org.hamcrest.Matchers.not(org.hamcrest.Matchers.empty())));
    }

    @Test
    void seedBackfill_orgAdminAndAssistantExistAndIdempotent() throws Exception {
        // Mai Anh là org-ADMIN ACTIVE của tổ chức demo qua dữ liệu mẫu (kể cả DB cũ được backfill khi khởi động)
        String maiAnhToken = login("mai.anh@eduroom.vn", "Teacher123!");
        MvcResult mine = mockMvc.perform(get("/api/organizations/mine")
                        .header("Authorization", "Bearer " + maiAnhToken))
                .andExpect(status().isOk())
                .andReturn();
        String demoOrgId = extractFirst(mine.getResponse().getContentAsString(), "\"id\":(\\d+)");
        mockMvc.perform(get("/api/organizations/mine")
                        .header("Authorization", "Bearer " + maiAnhToken))
                .andExpect(jsonPath("$[?(@.slug == 'eduroom-demo')].myRole")
                        .value(org.hamcrest.Matchers.contains("ADMIN")))
                .andExpect(jsonPath("$[?(@.slug == 'eduroom-demo')].myStatus")
                        .value(org.hamcrest.Matchers.contains("ACTIVE")));

        // Tài khoản trợ giảng mẫu đăng nhập được với role ASSISTANT
        String assistantToken = login("assistant@eduroom.vn", "Assistant123!");
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + assistantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ASSISTANT"));

        // Chạy lại seed (nhánh DB đã có dữ liệu) không nhân đôi tài khoản trợ giảng/thành viên
        dataInitializer.run(null);
        dataInitializer.run(null);
        String adminToken = login("admin@eduroom.vn", "Admin123!");
        mockMvc.perform(get("/api/organizations/" + demoOrgId + "/members")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.email == 'assistant@eduroom.vn')]")
                        .value(org.hamcrest.Matchers.hasSize(1)));
        login("assistant@eduroom.vn", "Assistant123!");
    }

    @Test
    void consentOnBehalf_withSessionOfOtherOrg_rejected() throws Exception {
        // I1: ngoại lệ ghi hộ đa tổ chức không áp dụng khi có sessionId — org của buổi học luôn thắng.
        String victimTeacherToken = registerTeacher("p0.sesspoof.v@eduroom.vn");
        String victimOrgId = firstOrgId(victimTeacherToken);
        String victimClassId = createClass(victimTeacherToken, victimOrgId, "Lớp Session Spoof");
        String studentId = registerStudent("p0.sesspoof.student@eduroom.vn", "2008-01-01");
        addMember(victimTeacherToken, victimOrgId, "p0.sesspoof.student@eduroom.vn", "STUDENT");
        enroll(victimTeacherToken, victimClassId, studentId);
        String sessionId = createSession(victimTeacherToken, victimClassId, "Buổi nạn nhân", 11);

        String attackerToken = registerTeacher("p0.sesspoof.b@eduroom.vn");
        String attackerOrgId = firstOrgId(attackerToken);
        addMember(attackerToken, attackerOrgId, "p0.sesspoof.student@eduroom.vn", "STUDENT");

        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + attackerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"subjectUserId\":" + studentId
                                + ",\"sessionId\":" + sessionId
                                + ",\"organizationId\":" + attackerOrgId
                                + ",\"purpose\":\"RECORDING\",\"granted\":true,\"givenBy\":\"GUARDIAN\","
                                + "\"guardianName\":\"Kẻ Giả Mạo\",\"guardianContact\":\"0900000000\","
                                + "\"childAssent\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("ORGANIZATION_MISMATCH"));
    }

    @Test
    void consentGlobal_perOrgRowsDoNotOverwriteEachOther() throws Exception {
        // I2: consent toàn cục (sessionId=null) của cùng học sinh ở hai tổ chức là hai bản ghi độc lập.
        String teacherVToken = registerTeacher("p0.perorg.v@eduroom.vn");
        String orgVId = firstOrgId(teacherVToken);
        String studentId = registerStudent("p0.perorg.student@eduroom.vn", "2008-01-01");
        addMember(teacherVToken, orgVId, "p0.perorg.student@eduroom.vn", "STUDENT");
        String studentToken = login("p0.perorg.student@eduroom.vn", "Student123!");

        // Học sinh tự đồng thuận toàn cục -> rơi vào org đầu tiên (V)
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"RECORDING\",\"granted\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.organizationId").value(Integer.parseInt(orgVId)));

        // Org-ADMIN của B ghi hộ toàn cục cho cùng học sinh -> phải tạo bản ghi riêng trong B
        String teacherBToken = registerTeacher("p0.perorg.b@eduroom.vn");
        String orgBId = firstOrgId(teacherBToken);
        addMember(teacherBToken, orgBId, "p0.perorg.student@eduroom.vn", "STUDENT");
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + teacherBToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"subjectUserId\":" + studentId
                                + ",\"organizationId\":" + orgBId
                                + ",\"purpose\":\"RECORDING\",\"granted\":true,\"givenBy\":\"GUARDIAN\","
                                + "\"guardianName\":\"Phụ huynh B\",\"guardianContact\":\"0900000000\","
                                + "\"childAssent\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.organizationId").value(Integer.parseInt(orgBId)));

        // Consent ở V vẫn còn nguyên VALID; B có bản ghi riêng của mình
        mockMvc.perform(get("/api/consents/organization/" + orgVId)
                        .header("Authorization", "Bearer " + teacherVToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.userId == " + studentId + " && @.status == 'VALID')]")
                        .value(org.hamcrest.Matchers.not(org.hamcrest.Matchers.empty())));
        mockMvc.perform(get("/api/consents/organization/" + orgBId)
                        .header("Authorization", "Bearer " + teacherBToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.userId == " + studentId + " && @.status == 'VALID')]")
                        .value(org.hamcrest.Matchers.not(org.hamcrest.Matchers.empty())));
    }

    private static String guardianBody(String subjectUserId, boolean childAssent) {
        String subject = subjectUserId == null ? "" : "\"subjectUserId\":" + subjectUserId + ",";
        return "{" + subject + "\"purpose\":\"RECORDING\",\"granted\":true,\"givenBy\":\"GUARDIAN\","
                + "\"guardianName\":\"Phụ huynh A\",\"guardianRelation\":\"Mẹ\","
                + "\"guardianContact\":\"0900000000\",\"childAssent\":" + childAssent + "}";
    }

    private String registerTeacher(String email) throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"Teacher123!\","
                                + "\"fullName\":\"Giáo Viên P0\",\"role\":\"TEACHER\"}"))
                .andExpect(status().isCreated());
        return login(email, "Teacher123!");
    }

    private String registerStudent(String email, String dateOfBirth) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"Student123!\","
                                + "\"fullName\":\"Học Sinh P0\",\"role\":\"STUDENT\","
                                + "\"dateOfBirth\":\"" + dateOfBirth + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return extractFirst(result.getResponse().getContentAsString(), "\"id\":(\\d+)");
    }

    private String firstOrgId(String token) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/organizations/mine")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return extractFirst(result.getResponse().getContentAsString(), "\"id\":(\\d+)");
    }

    private String createClass(String token, String orgId, String title) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/classes")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + title + "\",\"subject\":\"Toán học\","
                                + "\"grade\":\"Lớp P0\",\"time\":\"02:00 – 03:00\",\"capacity\":30,"
                                + "\"organizationId\":" + orgId + "}"))
                .andExpect(status().isCreated())
                .andReturn();
        return extractFirst(result.getResponse().getContentAsString(), "\"id\":\"(\\d+)\"");
    }

    private void addMember(String token, String orgId, String email, String role) throws Exception {
        mockMvc.perform(post("/api/organizations/" + orgId + "/members")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"fullName\":\"Thành viên P0\","
                                + "\"role\":\"" + role + "\"}"))
                .andExpect(status().isCreated());
    }

    private void enroll(String token, String classId, String studentId) throws Exception {
        mockMvc.perform(post("/api/classes/" + classId + "/enrollments")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentId\":" + studentId + "}"))
                .andExpect(status().isCreated());
    }

    private String createSession(String token, String classId, String title, int day) throws Exception {
        String date = java.time.LocalDate.of(2033, 3, day).toString();
        MvcResult result = mockMvc.perform(post("/api/sessions")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + classId + ",\"title\":\"" + title + "\","
                                + "\"startsAt\":\"" + date + "T02:00:00\","
                                + "\"endsAt\":\"" + date + "T03:00:00\",\"room\":\"Phòng P0-" + day + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return extractFirst(result.getResponse().getContentAsString(), "\"id\":(\\d+)");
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

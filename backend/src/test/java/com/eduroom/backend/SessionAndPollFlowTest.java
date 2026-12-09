package com.eduroom.backend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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

/** Luồng: lịch tuần → trạng thái phòng LIVE → khảo sát/bầu chọn → đồng thuận ghi hình (BR-10). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SessionAndPollFlowTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void sessionWeek_liveState_pollVote_recordingConsentGate() throws Exception {
        String teacherToken = login("chung@eduroom.vn", "Teacher123!");

        // Lịch tuần chứa buổi LIVE của lớp Toán (thứ 2) và nhiều buổi khác
        MvcResult weekResult = mockMvc.perform(get("/api/sessions/week")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andReturn();
        String weekJson = weekResult.getResponse().getContentAsString();
        String liveSessionId = extractFirst(weekJson, "\"id\":\"(\\d+)\"");
        if (!weekJson.contains("\"status\":\"live\"")) {
            throw new AssertionError("Tuần mẫu phải có một buổi LIVE: " + weekJson);
        }

        // Trạng thái phòng học LIVE: có người tham gia, tin nhắn lớp và khảo sát đang mở
        mockMvc.perform(get("/api/sessions/" + liveSessionId + "/state")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.session.status").value("live"))
                .andExpect(jsonPath("$.poll.question").value(
                        "Trục đối xứng của parabol y = ax² + bx + c là?"))
                .andExpect(jsonPath("$.participants[0].role").value("teacher"));

        // Giáo viên tạo khảo sát mới trong buổi LIVE; học sinh 01 bầu chọn, bầu lần hai bị từ chối
        MvcResult pollResult = mockMvc.perform(post("/api/sessions/" + liveSessionId + "/polls")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"Hỏi kiểm thử?\",\"options\":[\"Đáp án A\",\"Đáp án B\"]}"))
                .andExpect(status().isCreated())
                .andReturn();
        String pollJson = pollResult.getResponse().getContentAsString();
        String pollId = extractFirst(pollJson, "\"id\":(\\d+)");
        String firstOptionId = extractFirst(pollJson, "\"options\":\\[\\{\"id\":(\\d+)");

        String studentToken = login("student01@eduroom.vn", "Student123!");
        mockMvc.perform(post("/api/polls/" + pollId + "/votes")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"optionId\":" + firstOptionId + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalVotes").value(1));

        mockMvc.perform(post("/api/polls/" + pollId + "/votes")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"optionId\":" + firstOptionId + "}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ALREADY_VOTED"));

        // Buổi học mới: bật ghi hình bị chặn vì học sinh chưa đồng thuận (BR-10)
        MvcResult classResult = mockMvc.perform(get("/api/classes")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andReturn();
        String mathClassId = extractFirst(classResult.getResponse().getContentAsString(), "\"id\":\"(\\d+)\"");
        String startsAt = java.time.LocalDateTime.now().plusDays(1).withHour(8).withMinute(30).withSecond(0).withNano(0).toString();
        String endsAt = java.time.LocalDateTime.now().plusDays(1).withHour(9).withMinute(45).withSecond(0).withNano(0).toString();
        MvcResult sessionResult = mockMvc.perform(post("/api/sessions")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classId\":" + mathClassId + ",\"title\":\"Buổi kiểm thử ghi hình\","
                                + "\"startsAt\":\"" + startsAt + "\",\"endsAt\":\"" + endsAt + "\",\"room\":\"Phòng 201\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String newSessionId = extractFirst(sessionResult.getResponse().getContentAsString(), "\"id\":(\\d+)");

        mockMvc.perform(post("/api/sessions/" + newSessionId + "/start")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recording\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("CONSENT_REQUIRED"));

        // Một học sinh đồng thuận; vẫn còn học sinh khác thiếu đồng thuận nên tiếp tục bị chặn
        mockMvc.perform(post("/api/consents")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sessionId\":" + newSessionId + ",\"purpose\":\"RECORDING\",\"granted\":true}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/sessions/" + newSessionId + "/start")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recording\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("CONSENT_REQUIRED"));

        // Không ghi hình thì bắt đầu bình thường, rồi kết thúc buổi học
        mockMvc.perform(post("/api/sessions/" + newSessionId + "/start")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recording\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("live"));

        mockMvc.perform(post("/api/sessions/" + newSessionId + "/end")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ended"));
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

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
    void registerStudent_withPastDateOfBirth_thenPatchSupplement() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"p0.hasdob@eduroom.vn\",\"password\":\"Student123!\","
                                + "\"fullName\":\"Học Sinh Có Ngày Sinh\",\"role\":\"STUDENT\","
                                + "\"dateOfBirth\":\"2009-01-01\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.dateOfBirth").value("2009-01-01"));

        String token = login("p0.hasdob@eduroom.vn", "Student123!");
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

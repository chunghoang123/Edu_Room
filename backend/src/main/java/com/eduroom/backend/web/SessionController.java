package com.eduroom.backend.web;

import com.eduroom.backend.security.CurrentUser;
import com.eduroom.backend.service.SessionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/sessions")
@Tag(name = "Buổi học & phòng học trực tuyến", description = "Lịch tuần, bắt đầu/kết thúc buổi học, điểm danh, chat lớp")
public class SessionController {

    private final SessionService sessionService;

    public SessionController(SessionService sessionService) {
        this.sessionService = sessionService;
    }

    public record CreateSessionRequest(
            @NotNull(message = "Thiếu classId") Long classId,
            String title,
            @NotNull(message = "Thiếu thời gian bắt đầu") LocalDateTime startsAt,
            @NotNull(message = "Thiếu thời gian kết thúc") LocalDateTime endsAt,
            String room) {
    }

    public record StartSessionRequest(Boolean recording) {
    }

    public record AttendanceRequest(Boolean mic, Boolean camera, Boolean hand) {
    }

    public record SendMessageRequest(
            @NotBlank(message = "Tin nhắn không được để trống") @Size(max = 2000) String body) {
    }

    @GetMapping("/week")
    @Operation(summary = "Lịch học trong tuần chứa ngày được hỏi (mặc định tuần hiện tại)")
    public List<SessionService.ScheduleDto> week(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return sessionService.week(date == null ? LocalDate.now() : date);
    }

    @GetMapping
    @Operation(summary = "Danh sách buổi học của một lớp (truyền ?classId=)")
    public List<SessionService.SessionDto> listByClass(@RequestParam Long classId) {
        return sessionService.listByClass(classId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Tạo buổi học mới trong lịch của lớp")
    public SessionService.SessionDto create(@Valid @RequestBody CreateSessionRequest request) {
        return sessionService.create(CurrentUser.require(), new SessionService.CreateSessionCommand(
                request.classId(), request.title(), request.startsAt(), request.endsAt(), request.room()));
    }

    @PostMapping("/{id}/start")
    @Operation(summary = "Bắt đầu buổi học (đặt LIVE, tùy chọn bật ghi hình kèm kiểm tra đồng thuận)")
    public SessionService.SessionDto start(@PathVariable long id,
                                           @RequestBody(required = false) StartSessionRequest request) {
        boolean recording = request != null && Boolean.TRUE.equals(request.recording());
        return sessionService.start(id, CurrentUser.require(), recording);
    }

    @PostMapping("/{id}/end")
    @Operation(summary = "Kết thúc buổi học (chốt điểm danh)")
    public SessionService.SessionDto end(@PathVariable long id) {
        return sessionService.end(id, CurrentUser.require());
    }

    @PostMapping("/{id}/join")
    @Operation(summary = "Vào buổi học (tạo/cập nhật bản ghi điểm danh)")
    public SessionService.AttendanceDto join(@PathVariable long id) {
        return sessionService.join(id, CurrentUser.require());
    }

    @PatchMapping("/{id}/attendance/me")
    @Operation(summary = "Cập nhật trạng thái micro/camera/giơ tay của chính mình")
    public SessionService.AttendanceDto updateAttendance(@PathVariable long id,
                                                         @RequestBody AttendanceRequest request) {
        return sessionService.updateMyAttendance(id, CurrentUser.require(),
                request == null ? null : request.mic(),
                request == null ? null : request.camera(),
                request == null ? null : request.hand());
    }

    @GetMapping("/{id}/attendances")
    @Operation(summary = "Danh sách người tham gia buổi học")
    public List<SessionService.ParticipantDto> attendances(@PathVariable long id) {
        return sessionService.participants(id, CurrentUser.require());
    }

    @GetMapping("/{id}/state")
    @Operation(summary = "Trạng thái phòng học: buổi học + người tham gia + chat + khảo sát mới nhất")
    public SessionService.SessionStateDto state(@PathVariable long id) {
        return sessionService.state(id, CurrentUser.require());
    }

    @GetMapping("/{id}/messages")
    @Operation(summary = "Lịch sử chat trong buổi học")
    public List<SessionService.SessionMessageDto> messages(@PathVariable long id) {
        return sessionService.messages(id, CurrentUser.require());
    }

    @PostMapping("/{id}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Gửi tin nhắn vào chat của buổi học")
    public SessionService.SessionMessageDto sendMessage(@PathVariable long id,
                                                        @Valid @RequestBody SendMessageRequest request) {
        return sessionService.postMessage(id, CurrentUser.require(), request.body());
    }
}

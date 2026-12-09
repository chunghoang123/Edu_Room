package com.eduroom.backend.service;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.common.TimeFormatter;
import com.eduroom.backend.domain.Attendance;
import com.eduroom.backend.domain.ChatMessage;
import com.eduroom.backend.domain.ClassSession;
import com.eduroom.backend.domain.SchoolClass;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.AttendanceRepository;
import com.eduroom.backend.repository.ChatMessageRepository;
import com.eduroom.backend.repository.ClassEnrollmentRepository;
import com.eduroom.backend.repository.ClassSessionRepository;
import com.eduroom.backend.repository.ConsentRepository;
import com.eduroom.backend.security.AppUserPrincipal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Buổi học theo lịch tuần, vòng đời buổi học (SCHEDULED → LIVE → ENDED),
 * điểm danh/giơ tay/micro/camera, chat trong lớp và trạng thái phòng học trực tuyến.
 * Trước khi bật ghi hình có kiểm tra đồng thuận của học sinh (yêu cầu BR-10 trong SRS).
 */
@Service
@Transactional
public class SessionService {

    private final ClassSessionRepository sessionRepository;
    private final AttendanceRepository attendanceRepository;
    private final ClassEnrollmentRepository enrollmentRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final ConsentRepository consentRepository;
    private final ClassService classService;
    private final PollService pollService;
    private final AuditService auditService;

    public SessionService(ClassSessionRepository sessionRepository,
                          AttendanceRepository attendanceRepository,
                          ClassEnrollmentRepository enrollmentRepository,
                          ChatMessageRepository chatMessageRepository,
                          ConsentRepository consentRepository,
                          ClassService classService,
                          PollService pollService,
                          AuditService auditService) {
        this.sessionRepository = sessionRepository;
        this.attendanceRepository = attendanceRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.chatMessageRepository = chatMessageRepository;
        this.consentRepository = consentRepository;
        this.classService = classService;
        this.pollService = pollService;
        this.auditService = auditService;
    }

    /** Định dạng khớp ScheduleItem của giao diện (ngày Thứ 2 = 0). */
    public record ScheduleDto(String id, String title, String className, String start, String end,
                              int day, String room, String color, String status) {
    }

    public record SessionDto(Long id, Long classId, String title, String startsAt, String endsAt,
                             String room, String status, boolean recording) {
    }

    public record ParticipantDto(String id, String name, String role, boolean mic, boolean hand, boolean camera) {
    }

    public record AttendanceDto(Long id, Long sessionId, Long userId, boolean mic, boolean camera, boolean hand) {
    }

    public record SessionMessageDto(String id, String author, String text, String time, boolean mine) {
    }

    public record SessionStateDto(SessionDto session, List<ParticipantDto> participants,
                                  List<SessionMessageDto> messages, PollService.PollDto poll) {
    }

    public record CreateSessionCommand(Long classId, String title, LocalDateTime startsAt,
                                       LocalDateTime endsAt, String room) {
    }

    @Transactional(readOnly = true)
    public List<ScheduleDto> week(LocalDate date) {
        LocalDate monday = date.with(java.time.DayOfWeek.MONDAY);
        LocalDateTime from = monday.atStartOfDay();
        LocalDateTime to = monday.plusDays(7).atStartOfDay().minusNanos(1);
        return sessionRepository.findByStartsAtBetweenAndDeletedAtIsNullOrderByStartsAtAsc(from, to).stream()
                .map(this::toScheduleDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SessionDto> listByClass(long classId) {
        classService.loadActive(classId);
        return sessionRepository.findBySchoolClassIdAndDeletedAtIsNullOrderByStartsAtAsc(classId).stream()
                .map(this::toDto)
                .toList();
    }

    public SessionDto create(AppUserPrincipal me, CreateSessionCommand command) {
        SchoolClass schoolClass = classService.loadActive(command.classId());
        classService.requireClassOwner(schoolClass, me);
        if (!command.endsAt().isAfter(command.startsAt())) {
            throw ApiException.badRequest("INVALID_TIME_RANGE", "Thời gian kết thúc phải sau thời gian bắt đầu");
        }
        ClassSession session = new ClassSession();
        session.setSchoolClass(schoolClass);
        session.setTitle(isBlank(command.title()) ? schoolClass.getTitle() : command.title().trim());
        session.setStartsAt(command.startsAt());
        session.setEndsAt(command.endsAt());
        session.setRoom(command.room());
        session.setStatus(ClassSession.SessionStatus.SCHEDULED);
        session.setRecording(false);
        sessionRepository.save(session);
        auditService.logById(me.userId(), "SESSION_CREATED", "Session", session.getId(), session.getTitle());
        return toDto(session);
    }

    public SessionDto start(long sessionId, AppUserPrincipal me, boolean recordingRequested) {
        ClassSession session = loadSession(sessionId);
        classService.requireClassOwner(session.getSchoolClass(), me);
        if (session.getStatus() != ClassSession.SessionStatus.SCHEDULED) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE",
                    "Buổi học không ở trạng thái chờ bắt đầu");
        }
        if (recordingRequested) {
            requireRecordingConsents(session);
            session.setRecording(true);
        }
        session.setStatus(ClassSession.SessionStatus.LIVE);
        session.setStartedAt(LocalDateTime.now());
        sessionRepository.save(session);
        auditService.logById(me.userId(), "SESSION_STARTED", "Session", session.getId(),
                session.isRecording() ? "recording=on" : "recording=off");
        return toDto(session);
    }

    public SessionDto end(long sessionId, AppUserPrincipal me) {
        ClassSession session = loadSession(sessionId);
        classService.requireClassOwner(session.getSchoolClass(), me);
        if (session.getStatus() != ClassSession.SessionStatus.LIVE) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE", "Buổi học chưa bắt đầu");
        }
        LocalDateTime now = LocalDateTime.now();
        session.setStatus(ClassSession.SessionStatus.ENDED);
        session.setEndedAt(now);
        sessionRepository.save(session);
        attendanceRepository.findBySessionIdOrderByJoinedAtAsc(sessionId).forEach(attendance -> {
            if (attendance.getLeftAt() == null) {
                attendance.setLeftAt(now);
                attendanceRepository.save(attendance);
            }
        });
        auditService.logById(me.userId(), "SESSION_ENDED", "Session", session.getId(), session.getTitle());
        return toDto(session);
    }

    public AttendanceDto join(long sessionId, AppUserPrincipal me) {
        ClassSession session = loadSession(sessionId);
        requireAccess(session, me);
        User user = classService.loadUser(me.userId());
        Attendance attendance = attendanceRepository.findBySessionIdAndUserId(sessionId, me.userId())
                .orElseGet(() -> {
                    Attendance created = new Attendance();
                    created.setSession(session);
                    created.setUser(user);
                    return created;
                });
        boolean firstJoin = attendance.getJoinedAt() == null;
        attendance.setJoinedAt(LocalDateTime.now());
        attendance.setLeftAt(null);
        if (firstJoin && session.getSchoolClass().getTeacher().getId().equals(me.userId())) {
            attendance.setMicOn(true);
            attendance.setCameraOn(true);
        }
        attendanceRepository.save(attendance);
        return toAttendanceDto(attendance);
    }

    public AttendanceDto updateMyAttendance(long sessionId, AppUserPrincipal me,
                                            Boolean mic, Boolean camera, Boolean hand) {
        loadSession(sessionId);
        Attendance attendance = attendanceRepository.findBySessionIdAndUserId(sessionId, me.userId())
                .orElseThrow(() -> ApiException.notFound("Bản ghi điểm danh của bạn trong buổi học", sessionId));
        if (mic != null) attendance.setMicOn(mic);
        if (camera != null) attendance.setCameraOn(camera);
        if (hand != null) attendance.setHandRaised(hand);
        attendanceRepository.save(attendance);
        return toAttendanceDto(attendance);
    }

    @Transactional(readOnly = true)
    public List<ParticipantDto> participants(long sessionId, AppUserPrincipal me) {
        ClassSession session = loadSession(sessionId);
        requireAccess(session, me);
        return attendanceRepository.findBySessionIdOrderByJoinedAtAsc(sessionId).stream()
                .sorted(Comparator
                        .comparing((Attendance a) -> !isStaff(a.getUser()))
                        .thenComparing(Attendance::getJoinedAt,
                                Comparator.nullsLast(Comparator.naturalOrder())))
                .map(a -> new ParticipantDto(
                        String.valueOf(a.getUser().getId()),
                        a.getUser().getFullName(),
                        a.getUser().getRole().name().toLowerCase(Locale.ROOT),
                        a.isMicOn(),
                        a.isHandRaised(),
                        a.isCameraOn()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SessionMessageDto> messages(long sessionId, AppUserPrincipal me) {
        ClassSession session = loadSession(sessionId);
        requireAccess(session, me);
        return chatMessageRepository.findBySessionIdOrderByCreatedAtAsc(sessionId).stream()
                .map(message -> toMessageDto(message, me))
                .toList();
    }

    public SessionMessageDto postMessage(long sessionId, AppUserPrincipal me, String body) {
        ClassSession session = loadSession(sessionId);
        requireAccess(session, me);
        ChatMessage message = new ChatMessage();
        message.setSession(session);
        message.setSender(classService.loadUser(me.userId()));
        message.setBody(body.trim());
        chatMessageRepository.save(message);
        return toMessageDto(message, me);
    }

    @Transactional(readOnly = true)
    public SessionStateDto state(long sessionId, AppUserPrincipal me) {
        ClassSession session = loadSession(sessionId);
        requireAccess(session, me);
        return new SessionStateDto(
                toDto(session),
                participants(sessionId, me),
                messages(sessionId, me),
                pollService.latestForSession(sessionId, me));
    }

    public boolean canAccess(ClassSession session, AppUserPrincipal me) {
        if (me.isAdmin()) {
            return true;
        }
        if (session.getSchoolClass().getTeacher().getId().equals(me.userId())) {
            return true;
        }
        if (enrollmentRepository.existsBySchoolClassIdAndStudentId(session.getSchoolClass().getId(), me.userId())) {
            return true;
        }
        return attendanceRepository.findBySessionIdAndUserId(session.getId(), me.userId()).isPresent();
    }

    private void requireAccess(ClassSession session, AppUserPrincipal me) {
        if (!canAccess(session, me)) {
            throw ApiException.forbidden("Bạn không tham gia buổi học này");
        }
    }

    private void requireRecordingConsents(ClassSession session) {
        List<Long> missingStudentIds = enrollmentRepository.findBySchoolClassIdOrderByIdAsc(session.getSchoolClass().getId()).stream()
                .map(e -> e.getStudent().getId())
                .filter(studentId -> !consentRepository.existsByUserIdAndSessionIdAndPurposeAndGrantedTrue(
                        studentId, session.getId(), "RECORDING"))
                .toList();
        if (!missingStudentIds.isEmpty()) {
            throw ApiException.badRequest("CONSENT_REQUIRED",
                    "Còn " + missingStudentIds.size() + " học sinh chưa đồng thuận ghi hình buổi học này (BR-10)");
        }
    }

    private boolean isStaff(User user) {
        return user.getRole() == User.Role.TEACHER
                || user.getRole() == User.Role.ASSISTANT
                || user.getRole() == User.Role.ADMIN;
    }

    private ScheduleDto toScheduleDto(ClassSession session) {
        SchoolClass schoolClass = session.getSchoolClass();
        return new ScheduleDto(
                String.valueOf(session.getId()),
                session.getTitle(),
                schoolClass.getGrade(),
                TimeFormatter.clockLabel(session.getStartsAt()),
                TimeFormatter.clockLabel(session.getEndsAt()),
                session.getStartsAt().getDayOfWeek().getValue() - 1,
                session.getRoom(),
                schoolClass.getAccent(),
                session.getStatus() == ClassSession.SessionStatus.LIVE ? "live" : null);
    }

    private SessionDto toDto(ClassSession session) {
        return new SessionDto(
                session.getId(),
                session.getSchoolClass().getId(),
                session.getTitle(),
                session.getStartsAt() == null ? null : session.getStartsAt().toString(),
                session.getEndsAt() == null ? null : session.getEndsAt().toString(),
                session.getRoom(),
                session.getStatus().name().toLowerCase(Locale.ROOT),
                session.isRecording());
    }

    private AttendanceDto toAttendanceDto(Attendance attendance) {
        return new AttendanceDto(
                attendance.getId(),
                attendance.getSession().getId(),
                attendance.getUser().getId(),
                attendance.isMicOn(),
                attendance.isCameraOn(),
                attendance.isHandRaised());
    }

    private SessionMessageDto toMessageDto(ChatMessage message, AppUserPrincipal me) {
        return new SessionMessageDto(
                String.valueOf(message.getId()),
                message.getSender().getFullName(),
                message.getBody(),
                TimeFormatter.clockLabel(message.getCreatedAt()),
                message.getSender().getId().equals(me.userId()));
    }

    private ClassSession loadSession(long sessionId) {
        return sessionRepository.findByIdAndDeletedAtIsNull(sessionId)
                .orElseThrow(() -> ApiException.notFound("Buổi học", sessionId));
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}

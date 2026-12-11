package com.eduroom.backend.config;

import com.eduroom.backend.domain.Assignment;
import com.eduroom.backend.domain.Attendance;
import com.eduroom.backend.domain.ChatMessage;
import com.eduroom.backend.domain.ClassEnrollment;
import com.eduroom.backend.domain.ClassSession;
import com.eduroom.backend.domain.Consent;
import com.eduroom.backend.domain.Conversation;
import com.eduroom.backend.domain.Course;
import com.eduroom.backend.domain.Material;
import com.eduroom.backend.domain.OrgMember;
import com.eduroom.backend.domain.Organization;
import com.eduroom.backend.domain.Poll;
import com.eduroom.backend.domain.PollOption;
import com.eduroom.backend.domain.PollVote;
import com.eduroom.backend.domain.SchoolClass;
import com.eduroom.backend.domain.Submission;
import com.eduroom.backend.domain.TodoTask;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.AssignmentRepository;
import com.eduroom.backend.repository.AttendanceRepository;
import com.eduroom.backend.repository.ChatMessageRepository;
import com.eduroom.backend.repository.ClassEnrollmentRepository;
import com.eduroom.backend.repository.ClassSessionRepository;
import com.eduroom.backend.repository.ConsentRepository;
import com.eduroom.backend.repository.ConversationRepository;
import com.eduroom.backend.repository.CourseRepository;
import com.eduroom.backend.repository.MaterialRepository;
import com.eduroom.backend.repository.OrgMemberRepository;
import com.eduroom.backend.repository.OrganizationRepository;
import com.eduroom.backend.repository.PollOptionRepository;
import com.eduroom.backend.repository.PollRepository;
import com.eduroom.backend.repository.PollVoteRepository;
import com.eduroom.backend.repository.SchoolClassRepository;
import com.eduroom.backend.repository.SubmissionRepository;
import com.eduroom.backend.repository.TodoTaskRepository;
import com.eduroom.backend.repository.UserRepository;
import com.eduroom.backend.domain.AuditLog;
import com.eduroom.backend.repository.AuditLogRepository;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Dữ liệu mẫu cho môi trường phát triển (chỉ chạy khi eduroom.seed.enabled=true
 * và chưa có người dùng nào). Nội dung khớp với dữ liệu mock phía frontend:
 * 6 lớp, lịch tuần, 5 bài tập, 6 tệp, 5 việc cần làm, 5 hội thoại và phòng học đang LIVE.
 *
 * <p>Tài khoản mẫu (chỉ dùng dev/test):</p>
 * <ul>
 *   <li>admin@eduroom.vn / Admin123!</li>
 *   <li>chung@eduroom.vn / Teacher123! (giáo viên chính của giao diện)</li>
 *   <li>Các giáo viên khác: mai.anh@, thu.ha@, minh.quan@, lan.phuong@, duc.huy@ / Teacher123!</li>
 *   <li>student01@eduroom.vn … student28@eduroom.vn / Student123!</li>
 * </ul>
 */
@Component
@ConditionalOnProperty(name = "eduroom.seed.enabled", havingValue = "true", matchIfMissing = true)
public class DataInitializer implements ApplicationRunner {

    private final UserRepository userRepository;
    private final SchoolClassRepository classRepository;
    private final ClassEnrollmentRepository enrollmentRepository;
    private final ClassSessionRepository sessionRepository;
    private final AttendanceRepository attendanceRepository;
    private final AssignmentRepository assignmentRepository;
    private final SubmissionRepository submissionRepository;
    private final MaterialRepository materialRepository;
    private final TodoTaskRepository taskRepository;
    private final ConversationRepository conversationRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final PollRepository pollRepository;
    private final PollOptionRepository pollOptionRepository;
    private final PollVoteRepository pollVoteRepository;
    private final ConsentRepository consentRepository;
    private final AuditLogRepository auditLogRepository;
    private final OrganizationRepository organizationRepository;
    private final OrgMemberRepository orgMemberRepository;
    private final CourseRepository courseRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(UserRepository userRepository,
                           SchoolClassRepository classRepository,
                           ClassEnrollmentRepository enrollmentRepository,
                           ClassSessionRepository sessionRepository,
                           AttendanceRepository attendanceRepository,
                           AssignmentRepository assignmentRepository,
                           SubmissionRepository submissionRepository,
                           MaterialRepository materialRepository,
                           TodoTaskRepository taskRepository,
                           ConversationRepository conversationRepository,
                           ChatMessageRepository chatMessageRepository,
                           PollRepository pollRepository,
                           PollOptionRepository pollOptionRepository,
                           PollVoteRepository pollVoteRepository,
                           ConsentRepository consentRepository,
                           AuditLogRepository auditLogRepository,
                           OrganizationRepository organizationRepository,
                           OrgMemberRepository orgMemberRepository,
                           CourseRepository courseRepository,
                           PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.classRepository = classRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.sessionRepository = sessionRepository;
        this.attendanceRepository = attendanceRepository;
        this.assignmentRepository = assignmentRepository;
        this.submissionRepository = submissionRepository;
        this.materialRepository = materialRepository;
        this.taskRepository = taskRepository;
        this.conversationRepository = conversationRepository;
        this.chatMessageRepository = chatMessageRepository;
        this.pollRepository = pollRepository;
        this.pollOptionRepository = pollOptionRepository;
        this.pollVoteRepository = pollVoteRepository;
        this.consentRepository = consentRepository;
        this.auditLogRepository = auditLogRepository;
        this.organizationRepository = organizationRepository;
        this.orgMemberRepository = orgMemberRepository;
        this.courseRepository = courseRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (userRepository.count() > 0) {
            // Nâng cấp dữ liệu dev cũ: bổ sung tổ chức mặc định và gán thành viên/lớp.
            ensureDefaultOrganization();
            return;
        }
        LocalDateTime now = LocalDateTime.now();
        LocalDate today = now.toLocalDate();
        LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));

        User admin = saveUser("admin@eduroom.vn", "Admin123!", "Quản trị viên", User.Role.ADMIN);
        User chung = saveUser("chung@eduroom.vn", "Teacher123!", "Thầy Hoàng Chung", User.Role.TEACHER);
        User maiAnh = saveUser("mai.anh@eduroom.vn", "Teacher123!", "Cô Mai Anh", User.Role.TEACHER);
        User thuHa = saveUser("thu.ha@eduroom.vn", "Teacher123!", "Cô Thu Hà", User.Role.TEACHER);
        User minhQuan = saveUser("minh.quan@eduroom.vn", "Teacher123!", "Thầy Minh Quân", User.Role.TEACHER);
        User lanPhuong = saveUser("lan.phuong@eduroom.vn", "Teacher123!", "Cô Lan Phương", User.Role.TEACHER);
        User ducHuy = saveUser("duc.huy@eduroom.vn", "Teacher123!", "Thầy Đức Huy", User.Role.TEACHER);
        User parentMinh = saveUser("parent.minh@eduroom.vn", "Parent123!", "Phụ huynh Minh Anh", User.Role.PARENT);
        User assistant = saveUser("assistant@eduroom.vn", "Assistant123!", "Trợ giảng EduRoom", User.Role.ASSISTANT);

        String[] studentNames = {
                "Nguyễn Minh Anh", "Trần Bảo Long", "Lê Khánh Linh", "Phạm Gia Huy", "Đỗ Thu Trang",
                "Vũ Hoàng Nam", "Ngô Quỳnh Chi", "Bùi Anh Khoa", "Hoàng Mai Chi", "Đặng Tuấn Anh",
                "Vũ Phương Linh", "Trần Quốc Bảo", "Lê Hoàng Nam", "Phạm Thu Hằng", "Đỗ Văn Đức",
                "Nguyễn Thanh Tùng", "Hoàng Khánh Vy", "Bùi Minh Quân", "Đặng Phương Anh", "Vũ Đức Anh",
                "Trần Mai Phương", "Lê Quốc Huy", "Phạm Khánh Linh", "Đỗ Minh Tuấn", "Nguyễn Hải Yến",
                "Hoàng Gia Bảo", "Bùi Thanh Thảo", "Đặng Văn Nam"
        };
        List<User> students = new ArrayList<>();
        for (int i = 0; i < studentNames.length; i++) {
            students.add(saveUser("student" + String.format("%02d", i + 1) + "@eduroom.vn",
                    "Student123!", studentNames[i], User.Role.STUDENT));
        }

        Organization demoOrg = new Organization("EduRoom Demo", "eduroom-demo",
                Organization.Type.SCHOOL, "Tổ chức mẫu dùng cho môi trường phát triển và kiểm thử.");
        organizationRepository.save(demoOrg);
        saveOrgMember(demoOrg, admin, OrgMember.Role.ADMIN);
        // Mai Anh là org-ADMIN của tổ chức demo để demo được trang quản trị tổ chức.
        saveOrgMember(demoOrg, maiAnh, OrgMember.Role.ADMIN);
        for (User teacher : List.of(chung, thuHa, minhQuan, lanPhuong, ducHuy)) {
            saveOrgMember(demoOrg, teacher, OrgMember.Role.TEACHER);
        }
        saveOrgMember(demoOrg, assistant, OrgMember.Role.ASSISTANT);
        saveOrgMember(demoOrg, parentMinh, OrgMember.Role.PARENT);
        for (User student : students) {
            saveOrgMember(demoOrg, student, OrgMember.Role.STUDENT);
        }

        Course mathCourse = saveCourse(demoOrg, "Toán học", "Toán 10 – Hàm số & Đồ thị", "Lớp 10A1");
        Course physicsCourse = saveCourse(demoOrg, "Vật lý", "Vật lý 11 – Điện trường", "Lớp 11B2");
        Course englishCourse = saveCourse(demoOrg, "Tiếng Anh", "Tiếng Anh 10 – Writing", "Lớp 10A1");
        Course literatureCourse = saveCourse(demoOrg, "Ngữ văn", "Ngữ văn 11 – Truyện ngắn", "Lớp 11B2");
        Course chemistryCourse = saveCourse(demoOrg, "Hóa học", "Hóa học 10 – Liên kết", "Lớp 10A1");
        Course historyCourse = saveCourse(demoOrg, "Lịch sử", "Lịch sử 11 – Việt Nam", "Lớp 11B2");

        SchoolClass math = saveClass(demoOrg, mathCourse, "Toán 10 – Hàm số & Đồ thị", "Toán học", "Lớp 10A1", chung,
                "Thứ 2, 4, 6", "08:30 – 09:45", 30, 68, SchoolClass.ClassStatus.LIVE, 12, 1, "math",
                "linear-gradient(135deg, #0b5e50 0%, #0e8a72 48%, #b8e86a 100%)", "#0e7c66");
        SchoolClass physics = saveClass(demoOrg, physicsCourse, "Vật lý 11 – Điện trường", "Vật lý", "Lớp 11B2", maiAnh,
                "Thứ 3, 5", "10:15 – 11:30", 32, 42, SchoolClass.ClassStatus.UPCOMING, 5, 2, "physics",
                "linear-gradient(135deg, #25324a 0%, #4b6a9b 55%, #b4c5ff 100%)", "#4c7dff");
        SchoolClass english = saveClass(demoOrg, englishCourse, "Tiếng Anh 10 – Writing", "Tiếng Anh", "Lớp 10A1", thuHa,
                "Thứ 2, 6", "14:00 – 15:15", 30, 81, SchoolClass.ClassStatus.UPCOMING, 3, 3, "english",
                "linear-gradient(135deg, #4c1d95 0%, #c026d3 55%, #f9a8d4 100%)", "#c026d3");
        SchoolClass literature = saveClass(demoOrg, literatureCourse, "Ngữ văn 11 – Truyện ngắn", "Ngữ văn", "Lớp 11B2", minhQuan,
                "Thứ 4", "15:45 – 17:00", 32, 55, SchoolClass.ClassStatus.UPCOMING, 0, 4, "literature",
                "linear-gradient(135deg, #7c2d12 0%, #d97706 52%, #fde68a 100%)", "#d97706");
        SchoolClass chemistry = saveClass(demoOrg, chemistryCourse, "Hóa học 10 – Liên kết", "Hóa học", "Lớp 10A1", lanPhuong,
                "Thứ 5", "08:30 – 09:45", 30, 34, SchoolClass.ClassStatus.UPCOMING, 7, 5, "chemistry",
                "linear-gradient(135deg, #064e3b 0%, #0d9488 55%, #99f6e4 100%)", "#0d9488");
        SchoolClass history = saveClass(demoOrg, historyCourse, "Lịch sử 11 – Việt Nam", "Lịch sử", "Lớp 11B2", ducHuy,
                "Thứ 6", "10:15 – 11:30", 32, 90, SchoolClass.ClassStatus.DONE, 0, 6, "history",
                "linear-gradient(135deg, #172554 0%, #2563eb 55%, #bfdbfe 100%)", "#2563eb");

        enroll(math, students, 24);
        enroll(physics, students, 28);
        enroll(english, students, 24);
        enroll(literature, students, 28);
        enroll(chemistry, students, 24);
        enroll(history, students, 28);

        // Lịch tuần (Thứ 2 = ngày 0 ... Thứ 7 = ngày 5), khớp SchedulePage.
        ClassSession liveSession = saveSession(math, monday, 8, 30, 9, 45, "Phòng 201",
                ClassSession.SessionStatus.LIVE);
        liveSession.setStartedAt(liveSession.getStartsAt());
        sessionRepository.save(liveSession);
        saveSession(physics, monday, 10, 15, 11, 30, "Phòng 305", ClassSession.SessionStatus.SCHEDULED);
        saveSession(english, monday, 14, 0, 15, 15, "Phòng 202", ClassSession.SessionStatus.SCHEDULED);
        saveSession(chemistry, monday.plusDays(1), 9, 0, 10, 15, "Phòng 108", ClassSession.SessionStatus.SCHEDULED);
        saveSession(literature, monday.plusDays(1), 13, 30, 14, 45, "Phòng 204", ClassSession.SessionStatus.SCHEDULED);
        saveSession(math, monday.plusDays(2), 8, 30, 9, 45, "Phòng 201", ClassSession.SessionStatus.SCHEDULED);
        saveSession(physics, monday.plusDays(2), 10, 15, 11, 30, "Phòng 305", ClassSession.SessionStatus.SCHEDULED);
        saveSession(english, monday.plusDays(2), 14, 0, 15, 15, "Phòng 202", ClassSession.SessionStatus.SCHEDULED);
        saveSession(chemistry, monday.plusDays(3), 8, 30, 9, 45, "Phòng 108", ClassSession.SessionStatus.SCHEDULED);
        saveSession(literature, monday.plusDays(3), 15, 45, 17, 0, "Phòng 204", ClassSession.SessionStatus.SCHEDULED);
        saveSession(math, monday.plusDays(4), 8, 30, 9, 45, "Phòng 201", ClassSession.SessionStatus.SCHEDULED);
        saveSession(english, monday.plusDays(4), 14, 0, 15, 15, "Phòng 202", ClassSession.SessionStatus.SCHEDULED);
        saveSession(history, monday.plusDays(5), 9, 0, 10, 15, "Phòng 206", ClassSession.SessionStatus.SCHEDULED);

        // Người tham gia buổi LIVE: giáo viên, trợ giảng và 24 học sinh lớp Toán.
        saveAttendance(liveSession, chung, liveSession.getStartsAt().minusMinutes(1), true, false, true);
        saveAttendance(liveSession, maiAnh, liveSession.getStartsAt(), false, false, false);
        for (int i = 0; i < 24; i++) {
            boolean hand = i == 0 || i == 4;
            boolean mic = i == 2;
            boolean camera = i == 2 || i == 5;
            saveAttendance(liveSession, students.get(i),
                    liveSession.getStartsAt().plusMinutes(1L + i), mic, hand, camera);
        }
        for (User student : students.subList(0, 24)) {
            saveConsent(student, liveSession, demoOrg, true, monday.atTime(8, 0));
        }
        saveConsent(chung, liveSession, demoOrg, true, monday.atTime(8, 0));

        // Chat trong buổi LIVE.
        saveSessionMessage(liveSession, students.get(0), today.atTime(9, 38),
                "Thầy ơi, phần xác định đỉnh parabol em chưa rõ ạ.");
        saveSessionMessage(liveSession, chung, today.atTime(9, 40),
                "Thầy vừa ghim công thức x = -b/2a ở góc bảng. Các em xem lại nhé.");
        saveSessionMessage(liveSession, students.get(2), today.atTime(9, 41),
                "Em thấy rồi ạ, cảm ơn thầy!");

        // Poll đang mở trong buổi LIVE: đáp án đúng A, tỉ lệ 12/2/3/1 như giao diện.
        Poll poll = new Poll();
        poll.setSession(liveSession);
        poll.setQuestion("Trục đối xứng của parabol y = ax² + bx + c là?");
        poll.setStatus(Poll.PollStatus.OPEN);
        poll.setCreatedBy(chung);
        poll.setCreatedAt(today.atTime(9, 35));
        poll.setUpdatedAt(today.atTime(9, 35));
        pollRepository.save(poll);
        String[] optionTexts = {"x = -b/2a", "x = b/2a", "x = -b/a", "x = b/a"};
        List<PollOption> options = new ArrayList<>();
        for (int i = 0; i < optionTexts.length; i++) {
            options.add(pollOptionRepository.save(new PollOption(poll, i, optionTexts[i])));
        }
        int[] votesPerOption = {12, 2, 3, 1};
        int studentIndex = 0;
        for (int o = 0; o < votesPerOption.length; o++) {
            for (int k = 0; k < votesPerOption[o]; k++) {
                pollVoteRepository.save(new PollVote(poll, options.get(o), students.get(studentIndex++)));
            }
        }

        // Bài tập + bài nộp (số lượng khớp giao diện: 18/24, 20/24, 12/28, 28/28, 24/24).
        LocalDateTime thursday = nextWeekdayAt(monday.plusDays(3), 10, 15, now);
        LocalDateTime friday = nextWeekdayAt(monday.plusDays(4), 15, 45, now);
        Assignment a1 = saveAssignment(math, "Kiểm tra 15 phút – Hàm số bậc hai", "Trắc nghiệm",
                today.atTime(12, 0), Assignment.AssignmentStatus.OPEN);
        Assignment a2 = saveAssignment(english, "Bài luận Unit 3 – My Future", "Tự luận",
                today.plusDays(1).atTime(17, 0), Assignment.AssignmentStatus.OPEN);
        Assignment a3 = saveAssignment(physics, "Báo cáo thí nghiệm Điện trường", "Báo cáo",
                thursday, Assignment.AssignmentStatus.OPEN);
        Assignment a4 = saveAssignment(literature, "Phân tích truyện ngắn", "Tự luận",
                friday, Assignment.AssignmentStatus.OPEN);
        Assignment a5 = saveAssignment(chemistry, "Bài tập liên kết hóa học", "Bài tập",
                today.minusDays(2).atTime(10, 15), Assignment.AssignmentStatus.CLOSED);

        seedSubmissions(a1, students.subList(0, 24), 18, 0, now);
        seedSubmissions(a2, students.subList(0, 24), 20, 20, now);
        seedSubmissions(a3, students.subList(0, 28), 12, 12, now);
        seedSubmissions(a4, students.subList(0, 28), 28, 20, now);
        seedSubmissions(a5, students.subList(0, 24), 24, 24, now);

        // Kho tài liệu (6 tệp như giao diện).
        saveMaterial("Bài giảng Hàm số bậc hai.pdf", Material.MaterialType.PDF, mb(12.4), chung, math,
                "#f26b5b", today.atTime(7, 45));
        saveMaterial("Đề kiểm tra 15 phút.docx", Material.MaterialType.DOC, mb(1.8), chung, math,
                "#4c7dff", today.minusDays(1).atTime(16, 20));
        saveMaterial("Video minh họa đồ thị.mp4", Material.MaterialType.VIDEO, mb(86), maiAnh, math,
                "#8b5cf6", LocalDateTime.of(2026, 12, 12, 10, 0));
        saveMaterial("Slide Vật lý 11 – Điện trường.pptx", Material.MaterialType.SLIDE, mb(24), maiAnh, physics,
                "#f59e0b", LocalDateTime.of(2026, 12, 11, 9, 0));
        saveMaterial("Bảng tuần hoàn tương tác.png", Material.MaterialType.IMAGE, mb(3.2), lanPhuong, chemistry,
                "#0d9488", LocalDateTime.of(2026, 12, 10, 11, 0));
        saveMaterial("Đề cương ôn tập HK1.pdf", Material.MaterialType.PDF, mb(8.6), minhQuan, literature,
                "#0e7c66", LocalDateTime.of(2026, 12, 8, 15, 0));

        // Việc cần làm của thầy Chung.
        saveTask(chung, "Chấm bài kiểm tra 15 phút", "Toán 10A1", math, TodoTask.TaskType.GRADING,
                today.atTime(12, 0), "Hạn 12:00 hôm nay", false, true);
        saveTask(chung, "Điểm danh lớp Vật lý", "Vật lý 11B2", physics, TodoTask.TaskType.ATTENDANCE,
                today.atTime(10, 15), "10:15 – 11:30", false, false);
        saveTask(chung, "Phản hồi bài luận Writing", "Tiếng Anh 10A1", english, TodoTask.TaskType.FEEDBACK,
                today.atTime(17, 0), "Hạn 17:00 hôm nay", false, false);
        saveTask(chung, "Chuẩn bị slide Hàm số bậc hai", "Toán 10A1", math, TodoTask.TaskType.PLANNING,
                today.plusDays(1).atTime(8, 30), "Trước 08:30 ngày mai", false, false);
        saveTask(chung, "Duyệt 5 bài tập nhóm", "Hóa học 10A1", chemistry, TodoTask.TaskType.GRADING,
                thursday.withHour(8).withMinute(30), "Thứ 5, 08:30", true, false);

        // Hộp tin nhắn.
        Conversation thread1 = saveConversation("Lớp Toán 10A1", chung, true, true, 3, today.atTime(9, 42));
        saveMessage(thread1, students.get(0), today.atTime(9, 38),
                "Thầy ơi, bài 3 câu b em chưa hiểu cách xác định đỉnh parabol.");
        saveMessage(thread1, chung, today.atTime(9, 40),
                "Em xem lại công thức x = -b/2a nhé. Thầy vừa ghim ví dụ ở đầu buổi học.");
        saveMessage(thread1, students.get(1), today.atTime(9, 41),
                "Thầy ơi, tài liệu bài giảng hôm nay có trên Kho tài liệu chưa ạ?");
        saveMessage(thread1, students.get(0), today.atTime(9, 42),
                "Thầy ơi, bài 3 câu b cho em hỏi thêm phần xác định đỉnh parabol ạ?");

        Conversation thread2 = saveConversation("Cô Mai Anh", chung, false, true, 0, today.atTime(8, 15));
        saveMessage(thread2, maiAnh, today.atTime(8, 15), "Mình đã cập nhật đề cương mới.");

        Conversation thread3 = saveConversation("Phụ huynh em Minh", chung, false, false, 0,
                today.minusDays(1).atTime(10, 20));
        saveMessage(thread3, parentMinh, today.minusDays(1).atTime(10, 20), "Cảm ơn thầy đã phản hồi.");

        Conversation thread4 = saveConversation("Nhóm tổ Toán", chung, true, false, 0,
                today.minusDays(1).atTime(9, 0));
        saveMessage(thread4, maiAnh, today.minusDays(1).atTime(9, 0), "Lịch họp tổ thứ 5 lúc 15:00.");

        Conversation thread5 = saveConversation("Hỗ trợ EduRoom", chung, false, false, 0,
                monday.atTime(9, 0));
        saveMessage(thread5, admin, monday.atTime(9, 0), "Hệ thống đã hoàn tất sao lưu.");

        auditLogRepository.save(new AuditLog(admin, "DATA_SEEDED", "System", null,
                "Initial demo data for dev/test profile"));
    }

    private User saveUser(String email, String rawPassword, String fullName, User.Role role) {
        User user = new User(email, passwordEncoder.encode(rawPassword), fullName, role);
        // Ngày sinh mẫu cố định theo vai trò: học sinh 17 tuổi ở 2026 (trên ngưỡng 16 để đồng thuận ghi hình mẫu hợp lệ).
        user.setDateOfBirth(switch (role) {
            case STUDENT -> java.time.LocalDate.of(2009, 6, 15);
            case TEACHER, ASSISTANT -> java.time.LocalDate.of(1990, 1, 15);
            case PARENT -> java.time.LocalDate.of(1980, 1, 15);
            case ADMIN -> java.time.LocalDate.of(1985, 1, 15);
        });
        return userRepository.save(user);
    }

    /**
     * Bổ sung tổ chức mặc định cho database dev đã có dữ liệu từ phiên bản trước,
     * đồng thời backfill các cột mới (org_id, max_score, trạng thái điểm danh).
     */
    private void ensureDefaultOrganization() {
        Organization organization = organizationRepository.findBySlug("eduroom-demo")
                .orElseGet(() -> organizationRepository.save(new Organization(
                        "EduRoom Demo", "eduroom-demo", Organization.Type.SCHOOL,
                        "Tổ chức mặc định được bổ sung tự động cho dữ liệu cũ.")));

        for (User user : userRepository.findAll()) {
            if (user.isDeleted()) {
                continue;
            }
            OrgMember.Role role = switch (user.getRole()) {
                case ADMIN -> OrgMember.Role.ADMIN;
                case TEACHER -> OrgMember.Role.TEACHER;
                case ASSISTANT -> OrgMember.Role.ASSISTANT;
                case STUDENT -> OrgMember.Role.STUDENT;
                case PARENT -> OrgMember.Role.PARENT;
            };
            saveOrgMember(organization, user, role);
        }

        Course defaultCourse = courseRepository
                .findByOrganizationIdAndDeletedAtIsNullOrderByNameAsc(organization.getId()).stream()
                .findFirst()
                .orElseGet(() -> saveCourse(organization, "Toán học", "Toán 10 – Hàm số & Đồ thị", "Lớp 10A1"));

        for (SchoolClass schoolClass : classRepository.findByDeletedAtIsNullOrderByIdAsc()) {
            boolean changed = false;
            if (schoolClass.getOrganization() == null) {
                schoolClass.setOrganization(organization);
                changed = true;
            }
            if (schoolClass.getCourse() == null) {
                schoolClass.setCourse(defaultCourse);
                changed = true;
            }
            if (changed) {
                classRepository.save(schoolClass);
            }
        }

        for (Assignment assignment : assignmentRepository.findByDeletedAtIsNullOrderByDueAtAsc()) {
            if (assignment.getMaxScore() <= 0) {
                assignment.setMaxScore(10);
                assignmentRepository.save(assignment);
            }
        }

        for (Attendance attendance : attendanceRepository.findAll()) {
            if (attendance.getStatus() == null) {
                attendance.setStatus(Attendance.Status.PRESENT);
                attendanceRepository.save(attendance);
            }
        }

        // Backfill idempotent cho DB cũ: Mai Anh là org-ADMIN demo; đảm bảo có tài khoản trợ giảng mẫu.
        userRepository.findByEmailIgnoreCaseAndDeletedAtIsNull("mai.anh@eduroom.vn").ifPresent(maiAnh ->
                orgMemberRepository.findByOrganizationIdAndUserIdAndDeletedAtIsNull(organization.getId(), maiAnh.getId())
                        .ifPresentOrElse(member -> {
                            if (member.getRole() != OrgMember.Role.ADMIN) {
                                member.setRole(OrgMember.Role.ADMIN);
                                orgMemberRepository.save(member);
                            }
                        }, () -> saveOrgMember(organization, maiAnh, OrgMember.Role.ADMIN)));
        User assistant = userRepository.findByEmailIgnoreCaseAndDeletedAtIsNull("assistant@eduroom.vn")
                .orElseGet(() -> saveUser("assistant@eduroom.vn", "Assistant123!", "Trợ giảng EduRoom", User.Role.ASSISTANT));
        saveOrgMember(organization, assistant, OrgMember.Role.ASSISTANT);
    }

    private void saveOrgMember(Organization organization, User user, OrgMember.Role role) {
        if (!orgMemberRepository.existsByOrganizationIdAndUserIdAndDeletedAtIsNull(
                organization.getId(), user.getId())) {
            orgMemberRepository.save(new OrgMember(organization, user, role, OrgMember.Status.ACTIVE));
        }
    }

    private Course saveCourse(Organization organization, String subject, String name, String grade) {
        Course course = new Course(organization, subject, name, grade);
        course.setDescription("Khóa học mẫu " + name);
        return courseRepository.save(course);
    }

    private SchoolClass saveClass(Organization organization, Course course, String title, String subject,
                                  String grade, User teacher, String schedule, String time, int capacity,
                                  int progress, SchoolClass.ClassStatus status, int todoCount, int pattern,
                                  String icon, String gradient, String accent) {
        SchoolClass entity = new SchoolClass();
        entity.setOrganization(organization);
        entity.setCourse(course);
        entity.setTitle(title);
        entity.setSubject(subject);
        entity.setGrade(grade);
        entity.setTeacher(teacher);
        entity.setSchedule(schedule);
        entity.setTime(time);
        entity.setCapacity(capacity);
        entity.setProgress(progress);
        entity.setStatus(status);
        entity.setTodoCount(todoCount);
        entity.setPattern(pattern);
        entity.setIcon(icon);
        entity.setGradient(gradient);
        entity.setAccent(accent);
        return classRepository.save(entity);
    }

    private void enroll(SchoolClass schoolClass, List<User> students, int count) {
        for (int i = 0; i < count; i++) {
            enrollmentRepository.save(new ClassEnrollment(schoolClass, students.get(i)));
        }
    }

    private ClassSession saveSession(SchoolClass schoolClass, LocalDate date, int startHour, int startMinute,
                                     int endHour, int endMinute, String room, ClassSession.SessionStatus status) {
        ClassSession session = new ClassSession();
        session.setSchoolClass(schoolClass);
        session.setTitle(schoolClass.getTitle());
        session.setStartsAt(LocalDateTime.of(date, LocalTime.of(startHour, startMinute)));
        session.setEndsAt(LocalDateTime.of(date, LocalTime.of(endHour, endMinute)));
        session.setRoom(room);
        session.setStatus(status);
        return sessionRepository.save(session);
    }

    private void saveAttendance(ClassSession session, User user, LocalDateTime joinedAt,
                                boolean mic, boolean hand, boolean camera) {
        Attendance attendance = new Attendance();
        attendance.setSession(session);
        attendance.setUser(user);
        attendance.setJoinedAt(joinedAt);
        attendance.setMicOn(mic);
        attendance.setHandRaised(hand);
        attendance.setCameraOn(camera);
        attendance.setStatus(Attendance.Status.PRESENT);
        attendance.setDurationSeconds(45 * 60);
        attendanceRepository.save(attendance);
    }

    private void saveConsent(User user, ClassSession session, Organization organization,
                             boolean granted, LocalDateTime decidedAt) {
        Consent consent = new Consent();
        consent.setUser(user);
        consent.setSession(session);
        consent.setPurpose("RECORDING");
        consent.setGranted(granted);
        consent.setOrganization(organization);
        consent.setGivenBy(Consent.GivenBy.SELF);
        consent.setStatus(granted ? Consent.ConsentStatus.VALID : Consent.ConsentStatus.WITHDRAWN);
        consent.setDecidedAt(decidedAt);
        consentRepository.save(consent);
    }

    private void saveSessionMessage(ClassSession session, User sender, LocalDateTime at, String body) {
        ChatMessage message = new ChatMessage();
        message.setSession(session);
        message.setSender(sender);
        message.setBody(body);
        message.setCreatedAt(at);
        message.setUpdatedAt(at);
        chatMessageRepository.save(message);
    }

    private Assignment saveAssignment(SchoolClass schoolClass, String title, String type,
                                      LocalDateTime dueAt, Assignment.AssignmentStatus status) {
        Assignment assignment = new Assignment();
        assignment.setSchoolClass(schoolClass);
        assignment.setTitle(title);
        assignment.setType(type);
        assignment.setDueAt(dueAt);
        assignment.setStatus(status);
        return assignmentRepository.save(assignment);
    }

    private void seedSubmissions(Assignment assignment, List<User> enrolled,
                                 int submittedCount, int gradedCount, LocalDateTime now) {
        for (int i = 0; i < submittedCount; i++) {
            Submission submission = new Submission();
            submission.setAssignment(assignment);
            submission.setStudent(enrolled.get(i));
            submission.setContent("Bài làm của " + enrolled.get(i).getFullName()
                    + " cho bài tập " + assignment.getTitle() + ".");
            submission.setCreatedAt(now.minusHours(5));
            submission.setUpdatedAt(now.minusHours(5));
            if (i < gradedCount) {
                submission.setScore(6.0 + ((i * 7) % 9) * 0.5);
                submission.setFeedback("Làm tốt, trình bày rõ ràng.");
                submission.setGradedAt(now.minusHours(2));
            }
            submissionRepository.save(submission);
        }
    }

    private void saveMaterial(String name, Material.MaterialType type, long sizeBytes, User owner,
                              SchoolClass schoolClass, String color, LocalDateTime modifiedAt) {
        Material material = new Material();
        material.setName(name);
        material.setType(type);
        material.setSizeBytes(sizeBytes);
        material.setOwner(owner);
        material.setSchoolClass(schoolClass);
        material.setColor(color);
        material.setCreatedAt(modifiedAt);
        material.setUpdatedAt(modifiedAt);
        materialRepository.save(material);
    }

    private void saveTask(User teacher, String title, String className, SchoolClass schoolClass,
                          TodoTask.TaskType type, LocalDateTime dueAt, String dueLabel,
                          boolean done, boolean urgent) {
        TodoTask task = new TodoTask();
        task.setTeacher(teacher);
        task.setTitle(title);
        task.setClassName(className);
        task.setSchoolClass(schoolClass);
        task.setType(type);
        task.setDueAt(dueAt);
        task.setDueLabel(dueLabel);
        task.setDone(done);
        task.setUrgent(urgent);
        taskRepository.save(task);
    }

    private Conversation saveConversation(String name, User owner, boolean group, boolean online,
                                          int unreadCount, LocalDateTime lastMessageAt) {
        Conversation conversation = new Conversation();
        conversation.setName(name);
        conversation.setOwner(owner);
        conversation.setGroup(group);
        conversation.setOnline(online);
        conversation.setUnreadCount(unreadCount);
        conversation.setLastMessageAt(lastMessageAt);
        return conversationRepository.save(conversation);
    }

    private void saveMessage(Conversation conversation, User sender, LocalDateTime at, String body) {
        ChatMessage message = new ChatMessage();
        message.setConversation(conversation);
        message.setSender(sender);
        message.setBody(body);
        message.setCreatedAt(at);
        message.setUpdatedAt(at);
        chatMessageRepository.save(message);
    }

    private static long mb(double megabytes) {
        return (long) (megabytes * 1024 * 1024);
    }

    /** Ngày thứ trong tuần này tại mốc giờ cho trước; nếu đã qua mốc đó thì lấy tuần sau. */
    private static LocalDateTime nextWeekdayAt(LocalDate date, int hour, int minute, LocalDateTime now) {
        LocalDateTime candidate = date.atTime(hour, minute);
        return candidate.isAfter(now) ? candidate : candidate.plusDays(7);
    }
}

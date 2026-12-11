package com.eduroom.backend.service;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.domain.ClassSession;
import com.eduroom.backend.domain.Poll;
import com.eduroom.backend.domain.PollOption;
import com.eduroom.backend.domain.PollVote;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.ClassEnrollmentRepository;
import com.eduroom.backend.repository.ClassSessionRepository;
import com.eduroom.backend.repository.PollOptionRepository;
import com.eduroom.backend.repository.PollRepository;
import com.eduroom.backend.repository.PollVoteRepository;
import com.eduroom.backend.repository.UserRepository;
import com.eduroom.backend.security.AppUserPrincipal;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Khảo sát nhanh (poll) trong buổi học: tạo, bầu chọn, xem kết quả theo thời gian thực. */
@Service
@Transactional
public class PollService {

    private final PollRepository pollRepository;
    private final PollOptionRepository optionRepository;
    private final PollVoteRepository voteRepository;
    private final ClassSessionRepository sessionRepository;
    private final ClassEnrollmentRepository enrollmentRepository;
    private final UserRepository userRepository;
    private final ClassService classService;
    private final AuditService auditService;

    public PollService(PollRepository pollRepository,
                       PollOptionRepository optionRepository,
                       PollVoteRepository voteRepository,
                       ClassSessionRepository sessionRepository,
                       ClassEnrollmentRepository enrollmentRepository,
                       UserRepository userRepository,
                       ClassService classService,
                       AuditService auditService) {
        this.pollRepository = pollRepository;
        this.optionRepository = optionRepository;
        this.voteRepository = voteRepository;
        this.sessionRepository = sessionRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.userRepository = userRepository;
        this.classService = classService;
        this.auditService = auditService;
    }

    public record OptionDto(Long id, String letter, String text, long votes, boolean selectedByMe) {
    }

    public record PollDto(Long id, String question, String status, List<OptionDto> options,
                          long totalVotes, long answeredCount, long totalStudents) {
    }

    public record CreatePollCommand(String question, List<String> options) {
    }

    public PollDto create(long sessionId, AppUserPrincipal me, CreatePollCommand command) {
        ClassSession session = loadSession(sessionId);
        requireSessionTeacher(session, me);
        if (session.getStatus() != ClassSession.SessionStatus.LIVE) {
            throw new ApiException(HttpStatus.CONFLICT, "SESSION_NOT_LIVE",
                    "Buổi học chưa bắt đầu nên chưa tạo được khảo sát");
        }
        if (command.options() == null || command.options().size() < 2 || command.options().size() > 6) {
            throw ApiException.badRequest("INVALID_OPTIONS", "Khảo sát cần từ 2 đến 6 lựa chọn");
        }
        User creator = loadUser(me.userId());
        Poll poll = new Poll();
        poll.setSession(session);
        poll.setQuestion(command.question().trim());
        poll.setStatus(Poll.PollStatus.OPEN);
        poll.setCreatedBy(creator);
        pollRepository.save(poll);
        for (int i = 0; i < command.options().size(); i++) {
            optionRepository.save(new PollOption(poll, i, command.options().get(i).trim()));
        }
        auditService.record(creator, orgIdOf(poll.getSession().getSchoolClass()), "POLL_CREATED", "Poll", poll.getId(), poll.getQuestion());
        return toDto(poll, me);
    }

    public PollDto vote(long pollId, AppUserPrincipal me, long optionId) {
        Poll poll = loadPoll(pollId);
        if (poll.getStatus() != Poll.PollStatus.OPEN) {
            throw new ApiException(HttpStatus.CONFLICT, "POLL_CLOSED", "Khảo sát đã đóng");
        }
        long classId = poll.getSession().getSchoolClass().getId();
        if (!enrollmentRepository.existsBySchoolClassIdAndStudentId(classId, me.userId())) {
            throw ApiException.forbidden("Bạn không thuộc lớp của buổi học này");
        }
        PollOption option = optionRepository.findById(optionId)
                .filter(o -> o.getPoll().getId().equals(pollId))
                .orElseThrow(() -> ApiException.badRequest("INVALID_OPTION", "Lựa chọn không thuộc khảo sát này"));
        if (voteRepository.findByPollIdAndStudentId(pollId, me.userId()).isPresent()) {
            throw ApiException.conflict("ALREADY_VOTED", "Bạn đã bầu chọn trong khảo sát này");
        }
        User student = loadUser(me.userId());
        voteRepository.save(new PollVote(poll, option, student));
        auditService.record(student, orgIdOf(poll.getSession().getSchoolClass()), "POLL_VOTED", "Poll", pollId, option.getText());
        return toDto(poll, me);
    }

    public PollDto close(long pollId, AppUserPrincipal me) {
        Poll poll = loadPoll(pollId);
        classService.requireClassOwner(poll.getSession().getSchoolClass(), me);
        if (poll.getStatus() != Poll.PollStatus.OPEN) {
            throw new ApiException(HttpStatus.CONFLICT, "POLL_ALREADY_CLOSED", "Khảo sát đã đóng");
        }
        poll.setStatus(Poll.PollStatus.CLOSED);
        pollRepository.save(poll);
        auditService.record(me.userId(), orgIdOf(poll.getSession().getSchoolClass()), "POLL_CLOSED", "Poll", poll.getId(), poll.getQuestion());
        return toDto(poll, me);
    }

    @Transactional(readOnly = true)
    public PollDto get(long pollId, AppUserPrincipal me) {
        Poll poll = loadPoll(pollId);
        ClassSession session = poll.getSession();
        boolean teacher = session.getSchoolClass().getTeacher().getId().equals(me.userId());
        boolean enrolled = enrollmentRepository.existsBySchoolClassIdAndStudentId(
                session.getSchoolClass().getId(), me.userId());
        if (!me.isAdmin() && !teacher && !enrolled) {
            throw ApiException.forbidden("Bạn không tham gia buổi học của khảo sát này");
        }
        return toDto(poll, me);
    }

    @Transactional(readOnly = true)
    public PollDto latestForSession(long sessionId, AppUserPrincipal me) {
        return pollRepository.findFirstBySessionIdOrderByCreatedAtDesc(sessionId)
                .map(poll -> toDto(poll, me))
                .orElse(null);
    }

    public PollDto toDto(Poll poll, AppUserPrincipal me) {
        Map<Long, Long> votesByOption = new HashMap<>();
        for (Object[] row : voteRepository.countByPollGroupByOption(poll.getId())) {
            votesByOption.put((Long) row[0], (Long) row[1]);
        }
        Long myOptionId = voteRepository.findByPollIdAndStudentId(poll.getId(), me.userId())
                .map(v -> v.getOption().getId())
                .orElse(null);
        List<OptionDto> options = optionRepository.findByPollIdOrderByPositionAsc(poll.getId()).stream()
                .map(option -> new OptionDto(
                        option.getId(),
                        String.valueOf((char) ('A' + option.getPosition())),
                        option.getText(),
                        votesByOption.getOrDefault(option.getId(), 0L),
                        option.getId().equals(myOptionId)))
                .toList();
        long totalVotes = voteRepository.countByPollId(poll.getId());
        long totalStudents = enrollmentRepository.countBySchoolClassId(poll.getSession().getSchoolClass().getId());
        return new PollDto(poll.getId(), poll.getQuestion(),
                poll.getStatus().name().toLowerCase(Locale.ROOT), options,
                totalVotes, totalVotes, totalStudents);
    }

    private Poll loadPoll(long pollId) {
        return pollRepository.findById(pollId)
                .filter(p -> !p.isDeleted())
                .orElseThrow(() -> ApiException.notFound("Khảo sát", pollId));
    }

    private ClassSession loadSession(long sessionId) {
        return sessionRepository.findByIdAndDeletedAtIsNull(sessionId)
                .orElseThrow(() -> ApiException.notFound("Buổi học", sessionId));
    }

    private User loadUser(long userId) {
        return userRepository.findById(userId)
                .filter(u -> !u.isDeleted())
                .orElseThrow(() -> ApiException.notFound("Người dùng", userId));
    }

    private void requireSessionTeacher(ClassSession session, AppUserPrincipal me) {
        boolean owner = session.getSchoolClass().getTeacher().getId().equals(me.userId());
        if (!me.isAdmin() && !owner) {
            throw ApiException.forbidden("Chỉ giáo viên của lớp mới tạo được khảo sát");
        }
    }

    private static Long orgIdOf(com.eduroom.backend.domain.SchoolClass schoolClass) {
        return schoolClass == null || schoolClass.getOrganization() == null
                ? null : schoolClass.getOrganization().getId();
    }
}

package com.eduroom.backend.repository;

import com.eduroom.backend.domain.PollVote;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PollVoteRepository extends JpaRepository<PollVote, Long> {

    long countByPollId(Long pollId);

    Optional<PollVote> findByPollIdAndStudentId(Long pollId, Long studentId);

    /** Đếm phiếu theo từng lựa chọn: mỗi phần tử trả về là [optionId, số phiếu]. */
    @Query("select v.option.id, count(v) from PollVote v where v.poll.id = :pollId group by v.option.id")
    List<Object[]> countByPollGroupByOption(@Param("pollId") Long pollId);
}

package com.eduroom.backend.repository;

import com.eduroom.backend.domain.PollOption;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PollOptionRepository extends JpaRepository<PollOption, Long> {

    List<PollOption> findByPollIdOrderByPositionAsc(Long pollId);
}

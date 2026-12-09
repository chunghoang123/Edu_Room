package com.eduroom.backend.web;

import com.eduroom.backend.security.CurrentUser;
import com.eduroom.backend.service.PollService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Tag(name = "Khảo sát (poll)", description = "Tạo khảo sát trong buổi học, bầu chọn và xem kết quả")
public class PollController {

    private final PollService pollService;

    public PollController(PollService pollService) {
        this.pollService = pollService;
    }

    public record CreatePollRequest(
            @NotBlank(message = "Câu hỏi không được để trống") String question,
            @NotEmpty(message = "Cần ít nhất 2 lựa chọn") @Size(min = 2, max = 6, message = "Khảo sát cần 2 đến 6 lựa chọn")
            List<@NotBlank(message = "Lựa chọn không được để trống") String> options) {
    }

    public record VoteRequest(@NotNull(message = "Thiếu optionId") Long optionId) {
    }

    @PostMapping("/api/sessions/{sessionId}/polls")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Tạo khảo sát mới trong buổi học đang LIVE")
    public PollService.PollDto create(@PathVariable long sessionId, @Valid @RequestBody CreatePollRequest request) {
        return pollService.create(sessionId, CurrentUser.require(),
                new PollService.CreatePollCommand(request.question(), request.options()));
    }

    @GetMapping("/api/polls/{pollId}")
    @Operation(summary = "Xem kết quả hiện tại của một khảo sát")
    public PollService.PollDto get(@PathVariable long pollId) {
        return pollService.get(pollId, CurrentUser.require());
    }

    @PostMapping("/api/polls/{pollId}/votes")
    @Operation(summary = "Bầu chọn một lựa chọn (mỗi học sinh một phiếu)")
    public PollService.PollDto vote(@PathVariable long pollId, @Valid @RequestBody VoteRequest request) {
        return pollService.vote(pollId, CurrentUser.require(), request.optionId());
    }
}

package com.eduroom.backend.common;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * Định dạng nhãn thời gian/dung lượng tiếng Việt giống giao diện hiện tại,
 * ví dụ: "Hôm nay, 12:00", "Mai, 17:00", "Thứ 5, 10:15", "Hôm qua", "12.4 MB".
 */
public final class TimeFormatter {

    private static final DateTimeFormatter CLOCK = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private TimeFormatter() {
    }

    public static String weekdayName(LocalDate date) {
        DayOfWeek dow = date.getDayOfWeek();
        return switch (dow) {
            case MONDAY -> "Thứ 2";
            case TUESDAY -> "Thứ 3";
            case WEDNESDAY -> "Thứ 4";
            case THURSDAY -> "Thứ 5";
            case FRIDAY -> "Thứ 6";
            case SATURDAY -> "Thứ 7";
            case SUNDAY -> "Chủ nhật";
        };
    }

    /** Nhãn hạn nộp bài tập / mốc thời gian cho DTO, khớp các chuỗi giao diện đang dùng. */
    public static String dueLabel(LocalDateTime dueAt, boolean closed) {
        if (closed) {
            return "Đã đóng";
        }
        if (dueAt == null) {
            return "";
        }
        LocalDate today = LocalDate.now();
        LocalDate date = dueAt.toLocalDate();
        String time = dueAt.format(CLOCK);
        if (date.equals(today)) {
            return "Hôm nay, " + time;
        }
        if (date.equals(today.plusDays(1))) {
            return "Mai, " + time;
        }
        return weekdayName(date) + ", " + time;
    }

    /** Nhãn "đã sửa đổi" cho kho tài liệu: hôm nay/hôm qua kèm giờ, xa hơn thì ngày/tháng/năm. */
    public static String modifiedLabel(LocalDateTime ts) {
        if (ts == null) {
            return "";
        }
        LocalDate today = LocalDate.now();
        LocalDate date = ts.toLocalDate();
        if (date.equals(today)) {
            return "Hôm nay, " + ts.format(CLOCK);
        }
        if (date.equals(today.minusDays(1))) {
            return "Hôm qua, " + ts.format(CLOCK);
        }
        return ts.format(DATE);
    }

    /** Nhãn thời gian ở danh sách hội thoại: hôm nay hiện giờ, hôm qua, trong tuần hiện thứ, cũ hơn hiện ngày. */
    public static String threadTimeLabel(LocalDateTime ts) {
        if (ts == null) {
            return "";
        }
        LocalDate today = LocalDate.now();
        LocalDate date = ts.toLocalDate();
        if (date.equals(today)) {
            return ts.format(CLOCK);
        }
        if (date.equals(today.minusDays(1))) {
            return "Hôm qua";
        }
        if (date.isAfter(today.minusDays(7)) && date.isBefore(today)) {
            return weekdayName(date);
        }
        return ts.format(DATE);
    }

    public static String clockLabel(LocalDateTime ts) {
        return ts == null ? "" : ts.format(CLOCK);
    }

    /** Dung lượng dạng chuỗi như giao diện: "12.4 MB", "86 MB", "850 KB". */
    public static String formatSize(long bytes) {
        if (bytes < 1024) {
            return bytes + " B";
        }
        double kb = bytes / 1024.0;
        if (kb < 1024) {
            return String.format(Locale.US, "%.1f KB", kb).replace(".0 KB", " KB");
        }
        double mb = kb / 1024.0;
        if (mb == Math.floor(mb)) {
            return (long) mb + " MB";
        }
        return String.format(Locale.US, "%.1f MB", mb);
    }
}

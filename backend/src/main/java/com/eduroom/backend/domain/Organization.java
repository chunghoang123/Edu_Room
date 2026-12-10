package com.eduroom.backend.domain;

import com.eduroom.backend.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

/**
 * Tổ chức (trường học, trung tâm hoặc giáo viên độc lập) — bảng ORGANIZATIONS.
 * Mọi dữ liệu nghiệp vụ (khóa học, lớp, học liệu...) đều thuộc một tổ chức để
 * bảo đảm cách ly dữ liệu giữa các tenant (BR-09, NFR-SEC-03).
 */
@Entity
@Table(name = "organizations")
public class Organization extends BaseEntity {

    public enum Type {
        SCHOOL, CENTER, INDEPENDENT_TEACHER
    }

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true, length = 120)
    private String slug;

    @Enumerated(EnumType.STRING)
    @Column(name = "org_type", nullable = false, length = 30)
    private Type type;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private boolean enabled = true;

    // Cờ vận hành theo tổ chức (FR-ORG-11/BR-10): múi giờ mặc định cho lịch học và
    // quyền ghi hình/AI — tổ chức có thể tắt, các cổng nghiệp vụ phải kiểm tra trước khi xử lý.
    // Cột để nullable ở tầng JPA để bảng dev cũ (chưa có cột) không vỡ khi ddl-auto bổ sung;
    // dev-migration.sql đặt giá trị mặc định cho hàng cũ, OrgDto cũng có fallback tương tự.
    @Column(length = 50)
    private String timezone = "Asia/Ho_Chi_Minh";

    // Kiểu Boolean (nullable) để hàng cũ chưa backfill đọc được null và tầng trên coi null là "chưa tắt".
    @Column(name = "allow_recording")
    private Boolean allowRecording = Boolean.TRUE;

    @Column(name = "allow_ai")
    private Boolean allowAi = Boolean.TRUE;

    @Column(name = "recording_retention_days")
    private int recordingRetentionDays = 365;

    public Organization() {
    }

    public Organization(String name, String slug, Type type, String description) {
        this.name = name;
        this.slug = slug;
        this.type = type;
        this.description = description;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getSlug() {
        return slug;
    }

    public void setSlug(String slug) {
        this.slug = slug;
    }

    public Type getType() {
        return type;
    }

    public void setType(Type type) {
        this.type = type;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public String getTimezone() {
        return timezone;
    }

    public void setTimezone(String timezone) {
        this.timezone = timezone;
    }

    public Boolean isAllowRecording() {
        return allowRecording;
    }

    public void setAllowRecording(Boolean allowRecording) {
        this.allowRecording = allowRecording;
    }

    public Boolean isAllowAi() {
        return allowAi;
    }

    public void setAllowAi(Boolean allowAi) {
        this.allowAi = allowAi;
    }

    public int getRecordingRetentionDays() {
        return recordingRetentionDays;
    }

    public void setRecordingRetentionDays(int recordingRetentionDays) {
        this.recordingRetentionDays = recordingRetentionDays;
    }
}

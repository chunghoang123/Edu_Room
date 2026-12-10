package com.eduroom.backend.domain;

import com.eduroom.backend.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDateTime;

/**
 * Đồng thuận (CONSENTS — bảng bắt buộc cho MVP): học sinh/phụ huynh đồng ý
 * cho ghi hình buổi học, dùng để kiểm tra điều kiện trước khi bật ghi hình (BR-10).
 */
@Entity
@Table(name = "consents",
        uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "session_id", "purpose"}))
public class Consent extends BaseEntity {

    /** Ai là người đưa ra đồng thuận: chính chủ thể hay người giám hộ của trẻ em (FR-ORG-10). */
    public enum GivenBy {
        SELF, GUARDIAN
    }

    /** Trạng thái hiệu lực; đồng bộ với granted (VALID ⇔ granted=true) để tương thích ngược. */
    public enum ConsentStatus {
        VALID, WITHDRAWN
    }

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id")
    private ClassSession session;

    @Column(nullable = false, length = 50)
    private String purpose;

    @Column(nullable = false)
    private boolean granted;

    @Column(name = "decided_at", nullable = false)
    private LocalDateTime decidedAt;

    // Tổ chức mà đồng thuận thuộc về (null với bản ghi cũ trước khi có cột này).
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "org_id")
    private Organization organization;

    @Enumerated(EnumType.STRING)
    @Column(name = "given_by", length = 20)
    private GivenBy givenBy = GivenBy.SELF;

    // Thông tin người giám hộ khi givenBy=GUARDIAN (trẻ em dưới 16 — Luật 91/2025 Điều 24).
    @Column(name = "guardian_name", length = 150)
    private String guardianName;

    @Column(name = "guardian_relation", length = 80)
    private String guardianRelation;

    @Column(name = "guardian_contact", length = 150)
    private String guardianContact;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "guardian_user_id")
    private User guardianUser;

    // Đồng thuận của chính trẻ (bắt buộc với trẻ từ đủ 7 đến dưới 16 khi ghi hình/AI).
    @Column(name = "child_assent", nullable = false)
    private boolean childAssent = false;

    // Khóa file minh chứng đồng thuận trên object storage (MVP chỉ lưu khóa, chưa có file thật).
    @Column(name = "evidence_file_key", length = 500)
    private String evidenceFileKey;

    @Column(name = "policy_version", length = 20)
    private String policyVersion = "1.0";

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private ConsentStatus status = ConsentStatus.WITHDRAWN;

    public Consent() {
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public ClassSession getSession() {
        return session;
    }

    public void setSession(ClassSession session) {
        this.session = session;
    }

    public String getPurpose() {
        return purpose;
    }

    public void setPurpose(String purpose) {
        this.purpose = purpose;
    }

    public boolean isGranted() {
        return granted;
    }

    public void setGranted(boolean granted) {
        this.granted = granted;
    }

    public LocalDateTime getDecidedAt() {
        return decidedAt;
    }

    public void setDecidedAt(LocalDateTime decidedAt) {
        this.decidedAt = decidedAt;
    }

    public Organization getOrganization() {
        return organization;
    }

    public void setOrganization(Organization organization) {
        this.organization = organization;
    }

    public GivenBy getGivenBy() {
        return givenBy;
    }

    public void setGivenBy(GivenBy givenBy) {
        this.givenBy = givenBy;
    }

    public String getGuardianName() {
        return guardianName;
    }

    public void setGuardianName(String guardianName) {
        this.guardianName = guardianName;
    }

    public String getGuardianRelation() {
        return guardianRelation;
    }

    public void setGuardianRelation(String guardianRelation) {
        this.guardianRelation = guardianRelation;
    }

    public String getGuardianContact() {
        return guardianContact;
    }

    public void setGuardianContact(String guardianContact) {
        this.guardianContact = guardianContact;
    }

    public User getGuardianUser() {
        return guardianUser;
    }

    public void setGuardianUser(User guardianUser) {
        this.guardianUser = guardianUser;
    }

    public boolean isChildAssent() {
        return childAssent;
    }

    public void setChildAssent(boolean childAssent) {
        this.childAssent = childAssent;
    }

    public String getEvidenceFileKey() {
        return evidenceFileKey;
    }

    public void setEvidenceFileKey(String evidenceFileKey) {
        this.evidenceFileKey = evidenceFileKey;
    }

    public String getPolicyVersion() {
        return policyVersion;
    }

    public void setPolicyVersion(String policyVersion) {
        this.policyVersion = policyVersion;
    }

    public ConsentStatus getStatus() {
        return status;
    }

    public void setStatus(ConsentStatus status) {
        this.status = status;
    }
}

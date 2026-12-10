package com.eduroom.backend.domain;

import com.eduroom.backend.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.Period;

/** Người dùng hệ thống với phân quyền theo vai trò (RBAC trong SRS). */
@Entity
@Table(name = "users")
public class User extends BaseEntity {

    public enum Role {
        ADMIN, TEACHER, ASSISTANT, STUDENT, PARENT
    }

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role;

    @Column(nullable = false)
    private boolean enabled = true;

    // Ngày sinh để xác định nhóm tuổi/phụ thuộc đồng thuận của người giám hộ (FR-ORG-12).
    // Null = chưa rõ tuổi (ví dụ thành viên được mời trước khi bổ sung); xử lý null nằm ở ConsentService.
    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    public User() {
    }

    public User(String email, String passwordHash, String fullName, Role role) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.fullName = fullName;
        this.role = role;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public LocalDate getDateOfBirth() {
        return dateOfBirth;
    }

    public void setDateOfBirth(LocalDate dateOfBirth) {
        this.dateOfBirth = dateOfBirth;
    }

    /** Số tuổi tròn tính tại mốc cho trước; null khi chưa có ngày sinh. */
    public Integer ageYearsAt(LocalDate onDate) {
        if (dateOfBirth == null || onDate == null) {
            return null;
        }
        return Period.between(dateOfBirth, onDate).getYears();
    }

    /** Dưới 16 tuổi theo mốc mặc định của Luật 91/2025; false khi chưa rõ tuổi (xử lý null ở tầng service). */
    public boolean isUnder16() {
        Integer age = ageYearsAt(LocalDate.now());
        return age != null && age < 16;
    }
}

package com.eduroom.backend.service;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.common.TimeFormatter;
import com.eduroom.backend.domain.Material;
import com.eduroom.backend.domain.SchoolClass;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.MaterialRepository;
import com.eduroom.backend.security.AppUserPrincipal;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Kho học liệu (giai đoạn MVP lưu siêu dữ liệu tệp).
 * Tải nội dung tệp thật lên S3-compatible storage được bổ sung ở giai đoạn lưu trữ đối tượng.
 */
@Service
@Transactional
public class MaterialService {

    private final MaterialRepository materialRepository;
    private final ClassService classService;
    private final AuditService auditService;

    public MaterialService(MaterialRepository materialRepository,
                           ClassService classService,
                           AuditService auditService) {
        this.materialRepository = materialRepository;
        this.classService = classService;
        this.auditService = auditService;
    }

    public record MaterialDto(String id, String name, String type, String size, String modified,
                              String owner, String color) {
    }

    public record CreateMaterialCommand(String name, String type, Long sizeBytes, Long classId, String color) {
    }

    private static final Map<Material.MaterialType, String> DEFAULT_COLORS = Map.of(
            Material.MaterialType.PDF, "#cf4633",
            Material.MaterialType.DOC, "#4c7dff",
            Material.MaterialType.VIDEO, "#8b5cf6",
            Material.MaterialType.SLIDE, "#d97706",
            Material.MaterialType.IMAGE, "#0d9488",
            Material.MaterialType.OTHER, "#627266");

    @Transactional(readOnly = true)
    public List<MaterialDto> list(String query, String type) {
        Material.MaterialType parsedType = null;
        if (type != null && !type.isBlank()) {
            parsedType = parseType(type);
        }
        String q = query == null ? "" : query.trim();
        return materialRepository.search(q, parsedType).stream().map(this::toDto).toList();
    }

    public MaterialDto create(AppUserPrincipal me, CreateMaterialCommand command) {
        classService.requireTeacherOrAdmin(me);
        User owner = classService.loadUser(me.userId());
        Material.MaterialType parsedType = isBlank(command.type())
                ? Material.MaterialType.OTHER
                : parseType(command.type());
        long sizeBytes = command.sizeBytes() == null ? 0L : command.sizeBytes();
        if (sizeBytes < 0) {
            throw ApiException.badRequest("INVALID_SIZE", "Dung lượng tệp không hợp lệ");
        }
        SchoolClass schoolClass = command.classId() == null ? null : classService.loadActive(command.classId());

        Material material = new Material();
        material.setName(command.name().trim());
        material.setType(parsedType);
        material.setSizeBytes(sizeBytes);
        material.setOwner(owner);
        material.setSchoolClass(schoolClass);
        material.setColor(isBlank(command.color()) ? DEFAULT_COLORS.get(parsedType) : command.color().trim());
        materialRepository.save(material);
        auditService.log(owner, "MATERIAL_CREATED", "Material", material.getId(), material.getName());
        return toDto(material);
    }

    public void delete(long materialId, AppUserPrincipal me) {
        Material material = materialRepository.findByIdAndDeletedAtIsNull(materialId)
                .orElseThrow(() -> ApiException.notFound("Tài liệu", materialId));
        if (!me.isAdmin() && !material.getOwner().getId().equals(me.userId())) {
            throw ApiException.forbidden("Bạn không phải chủ sở hữu của tài liệu này");
        }
        material.markDeleted();
        materialRepository.save(material);
        auditService.logById(me.userId(), "MATERIAL_DELETED", "Material", materialId, material.getName());
    }

    @Transactional(readOnly = true)
    public MaterialDto toDto(Material material) {
        return new MaterialDto(
                String.valueOf(material.getId()),
                material.getName(),
                material.getType().name().toLowerCase(Locale.ROOT),
                TimeFormatter.formatSize(material.getSizeBytes()),
                TimeFormatter.modifiedLabel(material.getUpdatedAt()),
                material.getOwner().getFullName(),
                material.getColor());
    }

    private Material.MaterialType parseType(String type) {
        try {
            return Material.MaterialType.valueOf(type.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("INVALID_TYPE", "Loại tài liệu không hợp lệ: " + type);
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}

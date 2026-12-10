package com.school.user.controller;

import com.school.common.CurrentUser;
import com.school.common.PageResponse;
import com.school.common.PaginationUtils;
import com.school.common.enums.Role;
import com.school.user.dto.request.CreateUserRequest;
import com.school.user.dto.response.UserDTO;
import com.school.user.entity.User;
import com.school.user.service.UserService;
import jakarta.validation.Valid;
import lombok.Data;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.function.Function;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/me")
    public ResponseEntity<UserDTO> getMe() {
        User user = userService.getByUsername(CurrentUser.getUsername());
        return ResponseEntity.ok(UserDTO.fromEntity(user));
    }

    @PutMapping("/me")
    public ResponseEntity<UserDTO> updateMe(@RequestBody UpdateProfileRequest request) {
        User updated = userService.updateProfile(
                CurrentUser.getUsername(),
                request.getFullName(),
                request.getEmail()
        );
        return ResponseEntity.ok(UserDTO.fromEntity(updated));
    }

    @PutMapping("/me/change-password")
    public ResponseEntity<Map<String, String>> changeMyPassword(@RequestBody ChangePasswordRequest request) {
        userService.changeOwnPassword(
                CurrentUser.getUsername(),
                request.getCurrentPassword(),
                request.getNewPassword()
        );
        return ResponseEntity.ok(Map.of("message", "Password updated successfully"));
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PageResponse<UserDTO>> findAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String role
    ) {
        String cleanSearch = search != null ? search.trim().toLowerCase() : "";
        String cleanRole = role != null ? role.trim().toUpperCase() : "";

        List<UserDTO> filtered = userService.findAll().stream()
                .filter(u -> cleanRole.isEmpty() || u.getRole().name().equalsIgnoreCase(cleanRole))
                .filter(u -> cleanSearch.isEmpty()
                        || (u.getFullName() != null && u.getFullName().toLowerCase().contains(cleanSearch))
                        || u.getEmail().toLowerCase().contains(cleanSearch)
                        || u.getUsername().toLowerCase().contains(cleanSearch))
                .map(UserDTO::fromEntity)
                .toList();

        return ResponseEntity.ok(PaginationUtils.paginateAndSort(
                filtered,
                page,
                size,
                sort,
                Map.<String, Function<UserDTO, Comparable<?>>>of(
                        "id", UserDTO::getId,
                        "username", UserDTO::getUsername,
                        "fullName", u -> u.getFullName() != null ? u.getFullName() : "",
                        "email", UserDTO::getEmail,
                        "role", UserDTO::getRole
                )
        ));
    }

    @GetMapping("/{id}")
    public ResponseEntity<UserDTO> findById(@PathVariable Long id) {
        User current = userService.getByUsername(CurrentUser.getUsername());
        if (current.getRole() != Role.ADMIN && !current.getId().equals(id)) {
            throw new AccessDeniedException("Access denied");
        }
        return userService.findById(id)
                .map(UserDTO::fromEntity)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserDTO> create(@Valid @RequestBody CreateUserRequest request) {
        User created = userService.createFromRequest(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(UserDTO.fromEntity(created));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserDTO> update(@PathVariable Long id, @RequestBody AdminUpdateUserRequest request) {
        Role parsedRole = request.getRole() != null && !request.getRole().isBlank()
                ? Role.fromString(request.getRole())
                : null;
        User updated = userService.update(id, request.getFullName(), request.getEmail(), parsedRole, request.getActive());
        return ResponseEntity.ok(UserDTO.fromEntity(updated));
    }

    @PutMapping("/{id}/change-password")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> adminChangePassword(
            @PathVariable Long id,
            @RequestParam(required = false) String newPassword,
            @RequestBody(required = false) Map<String, String> body
    ) {
        String pwd = newPassword != null ? newPassword : (body != null ? body.get("newPassword") : null);
        userService.adminResetPassword(id, pwd);
        return ResponseEntity.ok(Map.of("message", "Password updated"));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        User current = userService.getByUsername(CurrentUser.getUsername());
        if (current.getId().equals(id)) {
            throw new IllegalArgumentException("Cannot delete currently signed-in administrator");
        }
        userService.delete(id);
        return ResponseEntity.ok(Map.of("message", "User deleted"));
    }

    @Data
    public static class UpdateProfileRequest {
        private String fullName;
        private String email;
    }

    @Data
    public static class ChangePasswordRequest {
        private String currentPassword;
        private String newPassword;
    }

    @Data
    public static class AdminUpdateUserRequest {
        private String fullName;
        private String email;
        private String role;
        private Boolean active;
    }
}
